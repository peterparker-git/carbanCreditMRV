import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
    minlength: [2, 'Project name must be at least 2 characters']
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  latitude: {
    type: Number,
    default: null,
    min: [-90, 'Latitude must be between -90 and 90'],
    max: [90, 'Latitude must be between -90 and 90']
  },
  longitude: {
    type: Number,
    default: null,
    min: [-180, 'Longitude must be between -180 and 180'],
    max: [180, 'Longitude must be between -180 and 180']
  },
  status: {
    type: String,
    default: 'draft',
    enum: ['draft', 'published', 'closed', 'pending']
  },
  eligibilityRules: {
    type: [String],
    default: []
  },
  requiredEvidence: {
    type: [String],
    default: []
  },
  boundary: {
    type: {
      type: String,
      enum: ['Polygon'],
      default: undefined
    },
    coordinates: {
      type: [[[Number]]],
      default: undefined
    }
  },
  boundaryVersion: {
    type: Number,
    default: 1
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Project = mongoose.model('Project', projectSchema);

export default Project;
