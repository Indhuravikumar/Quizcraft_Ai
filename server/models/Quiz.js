import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  question: { type: String, required: true },
  options: [{ type: String, required: true }],
  correctAnswer: { type: String, required: true },
  explanation: { type: String, required: true },
  hint: { type: String }, // Contextual hint for adaptive learning
  sourceSnippet: { type: String }, // Source-grounding snippet
  topic: { type: String },
  difficulty: { type: String } // For adaptive pool
});

const quizSchema = new mongoose.Schema({
  title: { type: String, default: 'AI Generated Quiz' },
  difficulty: { type: String, required: true },
  isAdaptive: { type: Boolean, default: false },
  sourceMaterial: { type: String }, // Persisted study text for grounding and tutoring
  topicCoverage: {
    sectionsFound: [{ type: String }],
    testedTopics: [{ type: String }],
    uncoveredTopics: [{ type: String }],
    totalSectionsCount: { type: Number, default: 0 },
    testedSectionsCount: { type: Number, default: 0 }
  },
  questions: [questionSchema],
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Quiz', quizSchema);
