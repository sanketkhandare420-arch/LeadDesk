import mongoose from 'mongoose';
import { config, assertRequiredConfig } from './config.js';
import { createApp } from './app.js';

assertRequiredConfig();

await mongoose.connect(config.mongoUri);
console.log('MongoDB connected');

createApp().listen(config.port, () => {
  console.log(`LeadDesk running on port ${config.port}`);
});
