"use server";

import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { ObjectId } from "mongodb";

import { getDatabase } from "@/lib/mongodb";
import { feedbackSchema } from "@/constants";

export async function createFeedback(params: CreateFeedbackParams) {
  const { interviewId, userId, transcript, feedbackId } = params;

  try {
    const formattedTranscript = transcript
      .map(
        (sentence: { role: string; content: string }) =>
          `- ${sentence.role}: ${sentence.content}\n`
      )
      .join("");

    const { object } = await generateObject({
      model: google("gemini-2.0-flash-001", {
        structuredOutputs: false,
      }),
      schema: feedbackSchema,
      prompt: `
        You are an AI interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories. Be thorough and detailed in your analysis. Don't be lenient with the candidate. If there are mistakes or areas for improvement, point them out.
        Transcript:
        ${formattedTranscript}

        Please score the candidate from 0 to 100 in the following areas. Do not add categories other than the ones provided:
        - **Communication Skills**: Clarity, articulation, structured responses.
        - **Technical Knowledge**: Understanding of key concepts for the role.
        - **Problem-Solving**: Ability to analyze problems and propose solutions.
        - **Cultural & Role Fit**: Alignment with company values and job role.
        - **Confidence & Clarity**: Confidence in responses, engagement, and clarity.
        `,
      system:
        "You are a professional interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories",
    });

    const feedback = {
      interviewId: interviewId,
      userId: userId,
      totalScore: object.totalScore,
      categoryScores: object.categoryScores,
      strengths: object.strengths,
      areasForImprovement: object.areasForImprovement,
      finalAssessment: object.finalAssessment,
      createdAt: new Date().toISOString(),
    };

    const db = await getDatabase();
    const feedbackCollection = db.collection("feedback");

    let feedbackIdResult: string;

    if (feedbackId) {
      await feedbackCollection.updateOne(
        { _id: new ObjectId(feedbackId) },
        { $set: feedback }
      );
      feedbackIdResult = feedbackId;
    } else {
      const result = await feedbackCollection.insertOne(feedback);
      feedbackIdResult = result.insertedId.toString();
    }

    return { success: true, feedbackId: feedbackIdResult };
  } catch (error) {
    console.error("Error saving feedback:", error);
    return { success: false };
  }
}

export async function getInterviewById(id: string): Promise<Interview | null> {
  try {
    const db = await getDatabase();
    const interviewsCollection = db.collection("interviews");

    const interview = await interviewsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!interview) return null;

    return {
      id: interview._id.toString(),
      ...interview,
    } as Interview;
  } catch (error) {
    console.error("Error getting interview:", error);
    return null;
  }
}

export async function getFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback | null> {
  const { interviewId, userId } = params;

  try {
    const db = await getDatabase();
    const feedbackCollection = db.collection("feedback");

    const feedback = await feedbackCollection.findOne({
      interviewId: interviewId,
      userId: userId,
    });

    if (!feedback) return null;

    return {
      id: feedback._id.toString(),
      ...feedback,
    } as Feedback;
  } catch (error) {
    console.error("Error getting feedback:", error);
    return null;
  }
}

export async function getLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<Interview[] | null> {
  const { userId, limit = 20 } = params;

  try {
    const db = await getDatabase();
    const interviewsCollection = db.collection("interviews");

    const interviews = await interviewsCollection
      .find({
        finalized: true,
        userId: { $ne: userId },
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    return interviews.map((doc) => ({
      id: doc._id.toString(),
      ...doc,
    })) as Interview[];
  } catch (error) {
    console.error("Error getting latest interviews:", error);
    return null;
  }
}

export async function getInterviewsByUserId(
  userId: string
): Promise<Interview[] | null> {
  try {
    const db = await getDatabase();
    const interviewsCollection = db.collection("interviews");

    const interviews = await interviewsCollection
      .find({
        userId: userId,
      })
      .sort({ createdAt: -1 })
      .toArray();

    return interviews.map((doc) => ({
      id: doc._id.toString(),
      ...doc,
    })) as Interview[];
  } catch (error) {
    console.error("Error getting interviews by user ID:", error);
    return null;
  }
}
