"use server";

import { currentUser } from "@clerk/nextjs/server";
import { getDatabase } from "@/lib/mongodb";

export async function signUp(params: SignUpParams) {
  const { uid, name, email } = params;

  try {
    const db = await getDatabase();
    const usersCollection = db.collection("users");

    // check if user exists in db
    const existingUser = await usersCollection.findOne({ clerkId: uid });
    if (existingUser) {
      return {
        success: false,
        message: "User already exists. Please sign in.",
      };
    }

    // save user to db
    await usersCollection.insertOne({
      clerkId: uid,
      name,
      email,
      createdAt: new Date(),
      // profileURL,
      // resumeURL,
    });

    return {
      success: true,
      message: "Account created successfully.",
    };
  } catch (error: any) {
    console.error("Error creating user:", error);

    return {
      success: false,
      message: "Failed to create account. Please try again.",
    };
  }
}

// Sign out is handled by Clerk middleware, so we don't need a custom function

// Get current user from Clerk and MongoDB
export async function getCurrentUser(): Promise<User | null> {
  try {
    const clerkUser = await currentUser();
    if (!clerkUser) return null;

    const db = await getDatabase();
    const usersCollection = db.collection("users");

    // get user info from db
    const userRecord = await usersCollection.findOne({
      clerkId: clerkUser.id,
    });

    if (!userRecord) {
      // If user doesn't exist in MongoDB, create it
      const newUser = {
        clerkId: clerkUser.id,
        name: clerkUser.firstName || clerkUser.emailAddresses[0]?.emailAddress || "",
        email: clerkUser.emailAddresses[0]?.emailAddress || "",
        profileURL: clerkUser.imageUrl,
        createdAt: new Date(),
      };

      await usersCollection.insertOne(newUser);

      return {
        id: newUser.clerkId,
        name: newUser.name,
        email: newUser.email,
        profileURL: newUser.profileURL,
      } as User;
    }

    return {
      id: userRecord.clerkId,
      name: userRecord.name,
      email: userRecord.email,
      profileURL: userRecord.profileURL || clerkUser.imageUrl,
    } as User;
  } catch (error) {
    console.log(error);
    return null;
  }
}

// Check if user is authenticated using Clerk
export async function isAuthenticated() {
  const clerkUser = await currentUser();
  return !!clerkUser;
}
