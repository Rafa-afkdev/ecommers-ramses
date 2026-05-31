"use server";

import { createClient } from "@/utils/supabase/server";

/**
 * Retrieves a user profile from Supabase by their Firebase UID.
 */
export async function getUser(firebaseUid: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("firebase_uid", firebaseUid)
    .single();

  if (error) {
    console.error("Error getting user from Supabase:", error);
    return null;
  }

  // Map database columns to UserType
  return {
    uid: data.firebase_uid || data.id,
    email: data.email || "",
    name: data.full_name || "",
    role: data.role === "admin" ? "admin" : "client",
    phone: data.phone || undefined,
    photoURL: data.avatar_url || undefined,
  };
}

/**
 * Retrieves or registers a user profile in Supabase in a single call to avoid roundtrips.
 */
export async function getOrCreateProfile(userData: {
  firebaseUid: string;
  email: string;
  name: string;
  photoURL?: string;
}) {
  const supabase = await createClient();

  // Try to get profile using maybeSingle to avoid throw/noisy errors
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("firebase_uid", userData.firebaseUid)
    .maybeSingle();

  if (error) {
    console.error("Error fetching user profile:", error);
  }

  if (data) {
    return {
      uid: data.firebase_uid || data.id,
      email: data.email || userData.email,
      name: data.full_name || userData.name,
      role: data.role === "admin" ? "admin" : "client",
      phone: data.phone || undefined,
      photoURL: data.avatar_url || undefined,
    };
  }

  // Create profile if it does not exist
  const profileId = crypto.randomUUID();
  const role = userData.email.includes("admin") ? "admin" : "customer";

  const { data: newData, error: insertError } = await supabase
    .from("profiles")
    .insert([
      {
        id: profileId,
        firebase_uid: userData.firebaseUid,
        full_name: userData.name,
        avatar_url: userData.photoURL || null,
        role: role,
        is_active: true,
      },
    ])
    .select()
    .single();

  if (insertError) {
    console.error("Error creating user profile in Supabase:", insertError);
    throw new Error(insertError.message);
  }

  return {
    uid: newData.firebase_uid,
    email: userData.email,
    name: newData.full_name,
    role: newData.role === "admin" ? "admin" : "client",
    photoURL: newData.avatar_url || undefined,
  };
}

/**
 * Registers a new user profile in Supabase linked to their Firebase UID.
 */
export async function serverSignup(userData: {
  firebaseUid: string;
  email: string;
  name: string;
  photoURL?: string;
}) {
  const supabase = await createClient();

  // Generate a random UUID for the profile id to satisfy the UUID primary key constraint,
  // and store the Firebase UID in the firebase_uid column.
  const profileId = crypto.randomUUID();

  // Map "client" role to database default "customer"
  const { data, error } = await supabase
    .from("profiles")
    .insert([
      {
        id: profileId,
        firebase_uid: userData.firebaseUid,
        full_name: userData.name,
        avatar_url: userData.photoURL || null,
        role: userData.email.includes("admin") ? "admin" : "customer",
        is_active: true,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Error creating user profile in Supabase:", error);
    throw new Error(error.message);
  }

  return {
    uid: data.firebase_uid,
    email: userData.email,
    name: data.full_name,
    role: data.role === "admin" ? "admin" : "client",
    photoURL: data.avatar_url || undefined,
  };
}

/**
 * Updates a user's profile details (e.g. name or phone) in Supabase.
 */
export async function updateProfile(
  firebaseUid: string,
  profileData: {
    name?: string;
    phone?: string;
  }
) {
  const supabase = await createClient();

  const updatePayload: any = {};
  if (profileData.name !== undefined) updatePayload.full_name = profileData.name;
  if (profileData.phone !== undefined) updatePayload.phone = profileData.phone;

  const { data, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("firebase_uid", firebaseUid)
    .select()
    .single();

  if (error) {
    console.error("Error updating user profile in Supabase:", error);
    throw new Error(error.message);
  }

  return {
    uid: data.firebase_uid,
    name: data.full_name,
    phone: data.phone,
    role: data.role === "admin" ? "admin" : "client",
  };
}

/**
 * Updates a user's avatar URL in Supabase.
 */
export async function updateAvatar(firebaseUid: string, avatarUrl: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("firebase_uid", firebaseUid)
    .select()
    .single();

  if (error) {
    console.error("Error updating avatar in Supabase:", error);
    throw new Error(error.message);
  }

  return {
    uid: data.firebase_uid,
    photoURL: data.avatar_url,
  };
}
