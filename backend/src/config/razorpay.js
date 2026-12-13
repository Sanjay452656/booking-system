const Razorpay = require('razorpay');

function getRazorpayConfigStatus() {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
        return { configured: false, reason: 'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing in backend/.env' };
    }
    return { configured: true, keyId, keySecret };
}

let cachedClient = null;
let cachedKeyId = null;

function getRazorpayClient() {
    const status = getRazorpayConfigStatus();
    if (!status.configured) {
        const err = new Error(status.reason);
        err.statusCode = 503;
        throw err;
    }

    if (!cachedClient || cachedKeyId !== status.keyId) {
        cachedClient = new Razorpay({
            key_id: status.keyId,
            key_secret: status.keySecret,
        });
        cachedKeyId = status.keyId;
    }

    return cachedClient;
}

module.exports = { getRazorpayClient, getRazorpayConfigStatus };
