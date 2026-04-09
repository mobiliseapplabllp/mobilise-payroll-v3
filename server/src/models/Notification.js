/**
 * Notification Model
 * ──────────────────
 * Stores in-app notifications for users.
 * Backward-compatible: purely additive, no existing models affected.
 */
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type:      { type: String, enum: ['payroll', 'leave', 'loan', 'employee', 'system'], default: 'system' },
  title:     { type: String, required: true },
  message:   { type: String },
  read:      { type: Boolean, default: false },
  link:      { type: String },  // Optional route to navigate to
  metadata:  { type: mongoose.Schema.Types.Mixed },  // Flexible extra data
  entityId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Entity' },
}, { timestamps: true });

// TTL: auto-delete notifications older than 90 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
// Compound index for fast user queries
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

/**
 * Helper to create and save a notification.
 * Call from any route/service:
 *   const { createNotification } = require('../models/Notification');
 *   await createNotification({ userId, type, title, message, link, entityId });
 */
async function createNotification({ userId, type, title, message, link, metadata, entityId }) {
  try {
    return await Notification.create({ userId, type, title, message, link, metadata, entityId });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null; // Non-blocking: notification failures should never break core workflows
  }
}

/**
 * Notify multiple users at once (e.g., all FINANCE users on payroll submission).
 */
async function notifyUsers({ userIds, type, title, message, link, metadata, entityId }) {
  try {
    const docs = userIds.map(userId => ({ userId, type, title, message, link, metadata, entityId }));
    return await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    console.error('Failed to bulk notify:', err.message);
    return [];
  }
}

module.exports = { Notification, createNotification, notifyUsers };
