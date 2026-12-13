const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    event: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
        required: true,
        index: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    status: {
        type: String,
        enum: ['PENDING', 'CONFIRMED', 'CANCELLED'],
        default: 'PENDING',
        index: true,
    },
    razorpayOrderId: {
        type: String,
        index: true,
    },
    razorpayPaymentId: {
        type: String,
    },
    amountPaid: {
        type: Number,
        min: 0,
    },
    expiresAt: {
        type: Date,
        // TTL index only applies when `expiresAt` is set on the document.
        // CONFIRMED and CANCELLED bookings unset `expiresAt` so they are never auto-deleted.
        index: { expireAfterSeconds: 0 },
    },
}, { timestamps: true });

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
