const Booking = require('../models/booking.model');
const Event = require('../models/event.model');

const HOLD_DURATION_MS = 5 * 60 * 1000;

/**
 * Atomically expires a single PENDING booking if its hold window has elapsed,
 * restoring its reserved seats back to the event.
 * Returns true if the booking was expired here, false otherwise.
 */
async function expireBookingIfNeeded(booking) {
    if (!booking || booking.status !== 'PENDING') return false;
    if (!booking.expiresAt || booking.expiresAt > new Date()) return false;

    const expired = await Booking.findOneAndUpdate(
        { _id: booking._id, status: 'PENDING', expiresAt: { $lte: new Date() } },
        { $set: { status: 'CANCELLED' }, $unset: { expiresAt: 1 } },
        { returnDocument: 'after' }
    );

    if (expired) {
        await Event.findByIdAndUpdate(expired.event, {
            $inc: { availableSeats: expired.quantity },
        });
        return true;
    }

    return false;
}

/**
 * Sweeps all expired PENDING bookings and returns their seats to event inventory.
 */
async function expireStaleBookings() {
    const now = new Date();
    const stale = await Booking.find({
        status: 'PENDING',
        expiresAt: { $lte: now },
    }).select('_id event quantity status expiresAt');

    for (const booking of stale) {
        await expireBookingIfNeeded(booking);
    }
}

async function createBooking(req, res) {
    try {
        const { eventId, quantity } = req.body;

        if (!eventId || !quantity) {
            return res.status(400).json({ message: 'Missing Fields' });
        }

        // Atomically reserve seats only if enough remain
        const event = await Event.findOneAndUpdate(
            {
                _id: eventId,
                availableSeats: { $gte: quantity },
            },
            {
                $inc: { availableSeats: -quantity },
            },
            { returnDocument: 'after' }
        );

        if (!event) {
            const exists = await Event.exists({ _id: eventId });
            return res.status(exists ? 400 : 404).json({
                message: exists ? 'Not enough seats available' : 'Event not found',
            });
        }

        let booking;
        try {
            booking = await Booking.create({
                user: req.user.id,
                event: eventId,
                quantity,
                status: 'PENDING',
                expiresAt: new Date(Date.now() + HOLD_DURATION_MS),
            });
        } catch (error) {
            // Roll back reserved seats if booking persistence fails
            await Event.findByIdAndUpdate(eventId, {
                $inc: { availableSeats: quantity },
            });
            throw error;
        }

        res.status(201).json({
            message: 'Booking Created',
            booking,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

async function confirmBooking(req, res) {
    try {
        const { bookingId } = req.body;

        const booking = await Booking.findById(bookingId).populate('event');
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.user.toString() !== req.user.id) {
            return res.status(403).json({
                message: 'Forbidden: You can only manage your own bookings',
            });
        }

        if (!booking.event) {
            return res.status(404).json({ message: 'Associated event no longer exists' });
        }

        // Paid events must go through Razorpay verification, never direct confirmation
        if (Number(booking.event.price) > 0) {
            return res.status(400).json({
                message: 'Payment is required for this event. Complete checkout to confirm.',
            });
        }

        if (await expireBookingIfNeeded(booking)) {
            return res.status(400).json({
                message: 'Booking hold has expired. Please reserve seats again.',
            });
        }

        const confirmed = await Booking.findOneAndUpdate(
            { _id: bookingId, user: req.user.id, status: 'PENDING' },
            {
                $set: { status: 'CONFIRMED', amountPaid: 0 },
                $unset: { expiresAt: 1 },
            },
            { returnDocument: 'after' }
        );

        if (!confirmed) {
            return res.status(400).json({ message: 'Invalid state' });
        }

        res.json({
            message: 'Booking Confirmed',
            booking: confirmed,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

async function cancelBooking(req, res) {
    try {
        const { bookingId } = req.body;

        const existing = await Booking.findById(bookingId);
        if (!existing) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (existing.user.toString() !== req.user.id) {
            return res.status(403).json({
                message: 'Forbidden: You can only manage your own bookings',
            });
        }

        // Atomic transition prevents double seat restoration on concurrent cancel requests
        const cancelled = await Booking.findOneAndUpdate(
            { _id: bookingId, user: req.user.id, status: 'PENDING' },
            {
                $set: { status: 'CANCELLED' },
                $unset: { expiresAt: 1 },
            },
            { returnDocument: 'after' }
        );

        if (!cancelled) {
            return res.status(400).json({ message: 'Only pending bookings can be cancelled' });
        }

        await Event.findByIdAndUpdate(cancelled.event, {
            $inc: { availableSeats: cancelled.quantity },
        });

        res.json({ message: 'Booking Cancelled', booking: cancelled });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

async function getMyBookings(req, res) {
    try {
        await expireStaleBookings();

        const bookings = await Booking.find({ user: req.user.id })
            .populate('event', 'title date price totalSeats availableSeats location category')
            .sort({ createdAt: -1 });

        res.json(bookings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

module.exports = {
    createBooking,
    confirmBooking,
    cancelBooking,
    getMyBookings,
    expireBookingIfNeeded,
    expireStaleBookings,
};
