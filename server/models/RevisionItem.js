import mongoose from 'mongoose';

const reviewHistoryEntrySchema = new mongoose.Schema({
  reviewedAt: { type: Date, default: Date.now },
  outcome: { 
    type: String, 
    enum: ['again', 'hard', 'good', 'easy'], 
    required: true 
  }, // SM-2 inspired recall outcome
  previousInterval: { type: Number, required: true }, // interval in days prior to this review
  newInterval: { type: Number, required: true },      // interval in days after this review
  accuracy: { type: Number },                         // optional percentage if tested via quiz/practice
  notes: { type: String }
});

const revisionItemSchema = new mongoose.Schema({
  topic: { type: String, required: true, unique: true }, // Normalized topic name
  status: {
    type: String,
    enum: ['learning', 'reviewing', 'mastered'],
    default: 'learning'
  },
  intervalDays: { type: Number, default: 1 },         // Current review interval in days (1, 3, 7, 14, 30...)
  easeFactor: { type: Number, default: 2.5 },          // Multiplier (SM-2 standard: initial 2.5, min 1.3)
  repetitions: { type: Number, default: 0 },          // Successful recall streak count
  totalReviews: { type: Number, default: 0 },         // Lifetime review count
  lastReviewedAt: { type: Date },                     // Date of most recent review session
  nextDueDate: { type: Date, required: true },        // Deterministic calculated due date
  
  // Evidence metrics from quiz attempts
  quizTotalQuestions: { type: Number, default: 0 },
  quizCorrectAnswers: { type: Number, default: 0 },
  quizAccuracy: { type: Number, default: 0 },         // percentage (0-100)
  hasSufficientEvidence: { type: Boolean, default: false }, // true if >= 3 questions answered
  repeatedErrorsCount: { type: Number, default: 0 },  // count of missed questions for this topic
  
  // Pedagogical reason why due / priority
  dueReason: { type: String, required: true },
  
  // Linked references for seamless recall actions
  sampleQuestions: [{
    questionId: { type: String },
    questionText: { type: String },
    options: [{ type: String }],
    correctAnswer: { type: String },
    explanation: { type: String },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' }
  }],
  lastQuizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz' },
  syncedAttemptIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'QuizAttempt' }], // Tracks synced attempts for complete idempotency
  
  // Spaced repetition history
  history: [reviewHistoryEntrySchema],
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexing for efficient query of due reviews
revisionItemSchema.index({ nextDueDate: 1 });
revisionItemSchema.index({ status: 1, nextDueDate: 1 });

export default mongoose.model('RevisionItem', revisionItemSchema);
