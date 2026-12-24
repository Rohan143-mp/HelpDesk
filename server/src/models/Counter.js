import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 1000 },
  },
  { versionKey: false }
);

export const Counter = mongoose.model('Counter', counterSchema);

export async function getNextTicketNumber() {
  // Bumps the counter in one atomic step (starting at 1001) so parallel
  // ticket submissions never end up with the same HD-XXXX number
  const counter = await Counter.findOneAndUpdate(
    { _id: 'ticket' },
    [
      {
        $set: {
          seq: { $add: [{ $ifNull: ['$seq', 1000] }, 1] },
        },
      },
    ],
    { new: true, upsert: true }
  );
  return `HD-${counter.seq}`;
}
