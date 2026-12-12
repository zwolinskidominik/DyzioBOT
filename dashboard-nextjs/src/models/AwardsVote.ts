import mongoose from "mongoose";

/** Głosy GameZone Awards - jeden dokument na osobę i edycję (można poprawiać do końca głosowania). */
const AwardsVoteSchema = new mongoose.Schema(
  {
    edition: { type: String, required: true },
    userId: { type: String, required: true },
    username: { type: String, default: "" },
    nick: { type: String, required: true },
    answers: { type: Map, of: String, default: {} },
    quotes: { type: [Number], default: [] },
  },
  { collection: "awards_votes", timestamps: true }
);
AwardsVoteSchema.index({ edition: 1, userId: 1 }, { unique: true });

export interface AwardsVoteDoc {
  edition: string;
  userId: string;
  username: string;
  nick: string;
  answers: Record<string, string>;
  quotes: number[];
  updatedAt: Date;
}

export default mongoose.models.AwardsVote || mongoose.model("AwardsVote", AwardsVoteSchema);
