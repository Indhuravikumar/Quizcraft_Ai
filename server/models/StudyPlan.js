import mongoose from 'mongoose';

const studyTaskSchema = new mongoose.Schema({
  id: { type: String, required: true },
  day: { type: String, required: true }, // e.g. "Monday", "Day 1", etc.
  date: { type: String }, // Optional YYYY-MM-DD
  title: { type: String, required: true },
  topic: { type: String, required: true },
  actionType: { 
    type: String, 
    enum: ['concept_review', 'targeted_practice', 'tutor_session', 'quiz_assessment', 'recall_exercise'],
    default: 'concept_review'
  },
  instructions: { type: String, required: true },
  estimatedDuration: { type: Number, required: true }, // in minutes
  reason: { type: String, required: true }, // Pedagogical explanation for why recommended
  completed: { type: Boolean, default: false },
  completedAt: { type: Date },
  linkedQuizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' }
});

const topicPrioritySchema = new mongoose.Schema({
  topic: { type: String, required: true },
  priority: { type: String, enum: ['high', 'medium', 'maintenance'], required: true },
  reason: { type: String, required: true },
  accuracy: { type: Number }, // verified percentage if attempts exist
  attemptsCount: { type: Number, default: 0 },
  hasSufficientData: { type: Boolean, default: false },
  isRecommended: { type: Boolean, default: false } // true for optional recommendations beyond primary focus scope
});

const studyPlanSchema = new mongoose.Schema({
  title: { type: String, required: true },
  goal: { type: String, required: true },
  examDate: { type: Date },
  dailyMinutes: { type: Number, required: true, default: 45 },
  studyDays: [{ type: String }], // e.g. ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  focusTopics: [{ type: String }],
  sourceQuizIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' }],
  topicPriorities: [topicPrioritySchema],
  tasks: [studyTaskSchema],
  isGeneralPlan: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Defensive schema validation: ensure sum of task durations for any study day never exceeds dailyMinutes budget
studyPlanSchema.pre('validate', function() {
  if (this.tasks && Array.isArray(this.tasks) && this.dailyMinutes > 0) {
    const dailyTotals = {};
    for (const task of this.tasks) {
      if (!task.day) continue;
      const dur = Number(task.estimatedDuration) || 0;
      dailyTotals[task.day] = (dailyTotals[task.day] || 0) + dur;
      if (dailyTotals[task.day] > this.dailyMinutes) {
        throw new Error(
          `Daily study budget exceeded on ${task.day}: scheduled ${dailyTotals[task.day]}m exceeds configured daily budget of ${this.dailyMinutes}m.`
        );
      }
    }
  }
});

export default mongoose.model('StudyPlan', studyPlanSchema);
