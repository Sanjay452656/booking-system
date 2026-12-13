const crypto = require('crypto');
const Booking = require('../models/booking.model');
const { getRazorpayClient, getRazorpayConfigStatus } = require('../config/razorpay');
const { expireBookingIfNeeded } = require('./booking.controller');

function timingSafeHexEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function extractGatewayError(error) {
    const gatewayCode = Number(error?.statusCode);
    const description = error?.error?.description || error?.message || 'Payment gateway request failed';

    // Never forward Razorpay's 401 to the browser as 401, which would trigger client JWT logout
    if (gatewayCode === 401) {
        return {
            status: 502,
            message: 'Payment gateway authentication failed. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
        };
    }

    if (gatewayCode >= 400 && gatewayCode < 500) {
        return { status: 400, message: description };
    }

    return { status: error?.statusCode || 500, message: description };
}

async function createOrder(req, res) {
    try {
        const { bookingId } = req.body;

        const booking = await Booking.findById(bookingId).populate('event');
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.user.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Forbidden: This is not your booking' });
        }

        if (booking.status !== 'PENDING') {
            return res.status(400).json({ message: `Cannot pay for a ${booking.status.toLowerCase()} booking` });
        }

        if (!booking.event) {
            return res.status(404).json({ message: 'Associated event no longer exists' });
        }

        if (await expireBookingIfNeeded(booking)) {
            return res.status(400).json({ message: 'Booking hold has expired. Please reserve seats again.' });
        }

        const amountInRupees = Number(booking.event.price) * Number(booking.quantity);
        if (amountInRupees <= 0) {
            return res.status(400).json({
                message: 'Free events do not require a payment order. Confirm the booking directly.',
            });
        }

        const amountInPaise = Math.round(amountInRupees * 100);
        if (amountInPaise < 100) {
            return res.status(400).json({ message: 'Minimum payable amount for online checkout is ₹1.' });
        }

        const razorpay = getRazorpayClient();

        // Reuse an existing open Razorpay order if amount matches (prevents duplicate orders on retry)
        if (booking.razorpayOrderId) {
            try {
                const existingOrder = await razorpay.orders.fetch(booking.razorpayOrderId);
                if (existingOrder && existingOrder.status === 'created' && existingOrder.amount === amountInPaise) {
                    return res.json({
                        orderId: existingOrder.id,
                        amount: existingOrder.amount,
                        currency: existingOrder.currency,
                    });
                }
            } catch {
                // Fall through and create a fresh order if the old one cannot be fetched
            }
        }

        const options = {
            amount: amountInPaise,
            currency: 'INR',
            receipt: `receipt_${booking._id}`,
            notes: {
                bookingId: booking._id.toString(),
                eventId: booking.event._id.toString(),
                userId: req.user.id,
            },
        };

        const order = await razorpay.orders.create(options);

        booking.razorpayOrderId = order.id;
        await booking.save();

        res.json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
        });
    } catch (error) {
        const { status, message } = extractGatewayError(error);
        console.error(`[PAYMENT:createOrder] ${message}`);
        res.status(status).json({ message });
    }
}

async function verifyPayment(req, res) {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;

        const config = getRazorpayConfigStatus();
        if (!config.configured) {
            return res.status(503).json({ message: config.reason });
        }

        const booking = await Booking.findById(bookingId).populate('event');
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.user.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Forbidden: This is not your booking' });
        }

        // Idempotent success if the same payment was already verified (e.g. via webhook or double submit)
        if (booking.status === 'CONFIRMED' && booking.razorpayPaymentId === razorpay_payment_id) {
            return res.json({
                message: 'Payment already verified, booking confirmed',
                booking,
            });
        }

        if (booking.status !== 'PENDING') {
            return res.status(400).json({ message: `Booking already ${booking.status.toLowerCase()}` });
        }

        // Ensure the verified Razorpay order actually belongs to this booking
        if (!booking.razorpayOrderId || booking.razorpayOrderId !== razorpay_order_id) {
            return res.status(400).json({ message: 'Order ID does not match this booking' });
        }

        const expectedSignature = crypto
            .createHmac('sha256', config.keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (!timingSafeHexEqual(expectedSignature, razorpay_signature)) {
            return res.status(400).json({ message: 'Invalid payment signature' });
        }

        const amountPaid = booking.event
            ? Math.round(Number(booking.event.price) * Number(booking.quantity) * 100) / 100
            : undefined;

        const confirmed = await Booking.findOneAndUpdate(
            {
                _id: bookingId,
                user: req.user.id,
                status: 'PENDING',
                razorpayOrderId: razorpay_order_id,
            },
            {
                $set: {
                    status: 'CONFIRMED',
                    razorpayPaymentId: razorpay_payment_id,
                    ...(amountPaid !== undefined ? { amountPaid } : {}),
                },
                $unset: { expiresAt: 1 },
            },
            { returnDocument: 'after' }
        );

        if (!confirmed) {
            return res.status(400).json({ message: 'Booking could not be confirmed' });
        }

        res.json({
            message: 'Payment successful, booking confirmed',
            booking: confirmed,
        });
    } catch (error) {
        const { status, message } = extractGatewayError(error);
        console.error(`[PAYMENT:verifyPayment] ${message}`);
        res.status(status).json({ message });
    }
}

async function handleWebhook(req, res) {
    try {
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
        if (!webhookSecret) {
            return res.status(503).json({ message: 'RAZORPAY_WEBHOOK_SECRET is not configured' });
        }

        const signature = req.headers['x-razorpay-signature'];
        if (!signature || !Buffer.isBuffer(req.body)) {
            return res.status(400).json({ message: 'Missing webhook signature or raw payload' });
        }

        const expected = crypto
            .createHmac('sha256', webhookSecret)
            .update(req.body)
            .digest('hex');

        if (!timingSafeHexEqual(expected, signature)) {
            return res.status(400).json({ message: 'Invalid webhook signature' });
        }

        const payload = JSON.parse(req.body.toString('utf8'));
        const eventType = payload?.event;

        if (eventType === 'payment.captured' || eventType === 'order.paid') {
            const paymentEntity = payload?.payload?.payment?.entity;
            const orderEntity = payload?.payload?.order?.entity;
            const orderId = paymentEntity?.order_id || orderEntity?.id;
            const paymentId = paymentEntity?.id;
            const bookingIdFromNotes = paymentEntity?.notes?.bookingId || orderEntity?.notes?.bookingId;

            const query = orderId
                ? { razorpayOrderId: orderId, status: 'PENDING' }
                : bookingIdFromNotes
                    ? { _id: bookingIdFromNotes, status: 'PENDING' }
                    : null;

            if (query) {
                const amountInRupees = paymentEntity?.amount != null
                    ? Math.round(Number(paymentEntity.amount)) / 100
                    : undefined;

                await Booking.findOneAndUpdate(
                    query,
                    {
                        $set: {
                            status: 'CONFIRMED',
                            ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
                            ...(amountInRupees !== undefined ? { amountPaid: amountInRupees } : {}),
                        },
                        $unset: { expiresAt: 1 },
                    },
                    { returnDocument: 'after' }
                );
            }
        }

        res.json({ received: true });
    } catch (error) {
        console.error(`[PAYMENT:webhook] ${error.message}`);
        res.status(500).json({ message: 'Webhook processing failed' });
    }
}

module.exports = { createOrder, verifyPayment, handleWebhook };
