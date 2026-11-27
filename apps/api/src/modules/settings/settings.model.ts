import mongoose, { Schema } from 'mongoose';

const brandingSchema = new Schema(
  {
    logoUrl: { type: String, trim: true },
    primaryColor: { type: String, default: '#0f766e', trim: true },
    tagLine: { type: String, maxlength: 160, trim: true },
  },
  { _id: false },
);

const contactSchema = new Schema(
  {
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    website: { type: String, trim: true },
  },
  { _id: false },
);

const localizationSchema = new Schema(
  {
    timezone: { type: String, default: 'Asia/Karachi', trim: true },
    currency: { type: String, default: 'PKR', trim: true },
    dateFormat: { type: String, default: 'YYYY-MM-DD', trim: true },
  },
  { _id: false },
);

const notificationsSchema = new Schema(
  {
    emailAlerts: { type: Boolean, default: true },
    smsAlerts: { type: Boolean, default: false },
    autoAttendanceAlerts: { type: Boolean, default: false },
  },
  { _id: false },
);

const staffSetupItemSchema = new Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const staffSetupSchema = new Schema(
  {
    departments: { type: [staffSetupItemSchema], default: [] },
    designations: { type: [staffSetupItemSchema], default: [] },
    employmentTypes: { type: [staffSetupItemSchema], default: [] },
    workShifts: { type: [staffSetupItemSchema], default: [] },
    qualifications: { type: [staffSetupItemSchema], default: [] },
    documentTypes: { type: [staffSetupItemSchema], default: [] },
  },
  { _id: false },
);

const navigationSchema = new Schema({
  layout: { type: String, enum: ['top', 'sidebar'], default: 'top' },
}, { _id: false });

const appearanceSchema = new Schema({
  theme: { type: String, enum: ['obsidian-gold', 'midnight-sapphire', 'emerald-luxe', 'royal-amethyst', 'arctic-platinum', 'champagne-ivory', 'graphite-silver', 'teal-ocean', 'navy-elite', 'sage-forest', 'violet-mist', 'jade-luxe', 'coastal-blue', 'plum-silk', 'olive-stone', 'iceberg'], default: 'obsidian-gold' },
}, { _id: false });

const teacherSelfAttendanceSchema = new Schema(
  {
    viewOwnAttendance: { type: Boolean, default: true },
    selfMarkingEnabled: { type: Boolean, default: false },
    allowedStatuses: {
      type: [String],
      enum: ['present', 'absent', 'half-day', 'on-leave'],
      default: ['present'],
    },
  },
  { _id: false },
);

export const organizationSettingsSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
      index: true,
    },
    branding: { type: brandingSchema, default: () => ({}) },
    contact: { type: contactSchema, default: () => ({}) },
    localization: { type: localizationSchema, default: () => ({}) },
    notifications: { type: notificationsSchema, default: () => ({}) },
    teacherSelfAttendance: {
      type: teacherSelfAttendanceSchema,
      default: () => ({}),
    },
    staffSetup: { type: staffSetupSchema, default: () => ({}) },
    navigation: { type: navigationSchema, default: () => ({}) },
    appearance: { type: appearanceSchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
);

export const OrganizationSettingsModel =
  mongoose.models.OrganizationSettings ??
  mongoose.model('OrganizationSettings', organizationSettingsSchema);
