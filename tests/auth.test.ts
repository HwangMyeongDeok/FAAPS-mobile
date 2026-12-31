/** Sign-in rules: students only, active only, password policy, reset link. */
import { Platform } from "react-native";

import { redirectSystemPath } from "../app/+native-intent";
import { config } from "@/config/api";
import { forgotPassword } from "@/lib/api/auth";
import { ApiError, http } from "@/lib/http";
import { googleExchangeErrorNotice, loginErrorNotice } from "@/lib/authErrors";
import { parseGoogleCallback } from "@/modules/auth/google";
import {
  dateOfBirthSchema,
  passwordContainsPersonalInfo,
  passwordSchema,
  phoneSchema,
  studentCodeSchema,
} from "@/modules/auth/schemas/register.schema";
import { resetPasswordSchema } from "@/modules/auth/schemas/auth.schema";
import { parseStudentId } from "@/modules/auth/studentId";
import { useAuthStore } from "@/stores/auth";
import type { AuthSession } from "@/types";

const session = (over: Partial<AuthSession> = {}) =>
  ({ id: "1", email: "a@fpt.edu.vn", fullName: "A", role: "STUDENT", status: "ACTIVE", ...over }) as AuthSession;

afterEach(() => jest.restoreAllMocks());

test("the base URL loses its trailing /api", () => {
  expect(config.apiBaseUrl).toBe("http://localhost:8081");
});

describe("sign in", () => {
  test("an active student is signed in", async () => {
    jest.spyOn(http, "post").mockResolvedValue(session());
    await useAuthStore.getState().signIn({ email: "a", password: "b" });
    expect(useAuthStore.getState().status).toBe("authenticated");
  });

  test.each(["ADVISOR", "ADMIN"])("%s looks like a wrong password and the server session is closed", async (role) => {
    const post = jest.spyOn(http, "post").mockResolvedValue(session({ role } as Partial<AuthSession>));
    await expect(useAuthStore.getState().signIn({ email: "a", password: "b" })).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(post).toHaveBeenCalledWith("/api/auth/logout");
    expect(useAuthStore.getState()).toMatchObject({ status: "unauthenticated", session: null });
  });

  test("starting next to a web admin session leaves that session alone", async () => {
    const os = Platform.OS;
    Platform.OS = "web";
    try {
      jest.spyOn(http, "get").mockResolvedValue(session({ role: "ADMIN" } as Partial<AuthSession>));
      const post = jest.spyOn(http, "post").mockResolvedValue(undefined);
      await useAuthStore.getState().hydrate();
      expect(post).not.toHaveBeenCalled();
      expect(useAuthStore.getState()).toMatchObject({ status: "unauthenticated", credentialsRejected: false });
    } finally {
      Platform.OS = os;
    }
  });

  test("an inactive student is refused", async () => {
    jest.spyOn(http, "post").mockResolvedValue(session({ status: "INACTIVE" } as Partial<AuthSession>));
    await expect(useAuthStore.getState().signIn({ email: "a", password: "b" })).rejects.toMatchObject({
      code: "ACCOUNT_INACTIVE",
    });
  });

  test("signing out clears the device even when the server fails", async () => {
    useAuthStore.setState({ session: session(), status: "authenticated" });
    jest.spyOn(http, "post").mockRejectedValue(new ApiError(500, "down"));
    await expect(useAuthStore.getState().signOut()).rejects.toMatchObject({ status: 500 });
    expect(useAuthStore.getState().session).toBeNull();
  });

  test("an unreachable server keeps the signed-in snapshot", async () => {
    useAuthStore.setState({ session: session(), status: "unknown" });
    jest.spyOn(http, "get").mockRejectedValue(new ApiError(0, "x", undefined, "NETWORK", "network"));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().status).toBe("authenticated");
  });

  test("notices tell locked, limited and unreachable apart", () => {
    expect(loginErrorNotice(new ApiError(423, "Locked")).title).toBe("Account locked");
    expect(loginErrorNotice(new ApiError(429, "Wait")).message).toBe("Wait");
    expect(loginErrorNotice(new ApiError(0, "Off")).title).toBe("Cannot reach the server");
    expect(loginErrorNotice(new ApiError(401, "x")).message).toMatch(/Invalid credentials/);
    expect(googleExchangeErrorNotice(new ApiError(401, "x", undefined, "INVALID_CREDENTIALS")).title).toBe("Students only");
  });
});

describe("password reset", () => {
  test("only the installed app asks for a link that opens the app", async () => {
    const post = jest.spyOn(http, "post").mockResolvedValue({});
    const os = Platform.OS;
    try {
      Platform.OS = "android";
      await forgotPassword(" a@fpt.edu.vn ");
      expect(post).toHaveBeenLastCalledWith("/api/auth/forgot-password", { email: "a@fpt.edu.vn", client: "mobile" });
      Platform.OS = "web";
      await forgotPassword("a@fpt.edu.vn");
      expect(post).toHaveBeenLastCalledWith("/api/auth/forgot-password", { email: "a@fpt.edu.vn" });
    } finally {
      Platform.OS = os;
    }
  });

  test("the emailed link opens the reset screen with its token", () => {
    const open = (path: string, initial = true) => redirectSystemPath({ path, initial });
    expect(open("faaps://auth/reset-password?token=ab12")).toBe("/reset-password?token=ab12");
    expect(open("/auth/reset-password?token=ab12")).toBe("/reset-password?token=ab12");
    expect(open("faaps://auth/callback?code=1")).toBe("/");
    expect(open("faaps://auth/callback?code=1", false)).toBeNull();
    expect(open("/transcript")).toBe("/transcript");
  });

  test("the reset form applies the backend password policy", () => {
    const ok = (password: string) => resetPasswordSchema.safeParse({ password, confirmPassword: password }).success;
    expect(ok("Abcdef1!")).toBe(true);
    for (const weak of ["abcdef1!", "ABCDEF1!", "Abcdefg!", "Abcdefg1", "Ab1!", `Aa1!${"x".repeat(69)}`]) {
      expect(ok(weak)).toBe(false);
    }
  });
});

describe("registration rules", () => {
  test("student ID", () => {
    expect(studentCodeSchema.parse(" se182965 ")).toBe("SE182965");
    for (const bad of ["XE182965", "SE002965", "SE232965", "SE18296"]) {
      expect(studentCodeSchema.safeParse(bad).success).toBe(false);
    }
    expect(parseStudentId("SE182965")).toMatchObject({ campusName: "Ho Chi Minh", groupName: "Engineering", cohort: "K18" });
    expect(parseStudentId("nope")).toBeNull();
  });

  test("phone and date of birth", () => {
    expect(phoneSchema.safeParse("0901234567").success).toBe(true);
    expect(phoneSchema.safeParse("0101234567").success).toBe(false);
    expect(dateOfBirthSchema.safeParse("2004-02-30").success).toBe(false);
    expect(dateOfBirthSchema.safeParse(`${new Date().getFullYear() - 10}-01-01`).success).toBe(false);
    expect(dateOfBirthSchema.safeParse("2004-02-29").success).toBe(true);
  });

  test("a password may not contain the name, student ID or email", () => {
    const person = { studentCode: "SE182965", fullName: "Nguyễn Văn Đạt", email: "datnv@fpt.edu.vn" };
    expect(passwordContainsPersonalInfo("Nguyen123!", person)).toBe(true);
    expect(passwordContainsPersonalInfo("X!182965a", person)).toBe(true);
    expect(passwordContainsPersonalInfo("Strong#Pass9", person)).toBe(false);
    expect(passwordSchema.safeParse("Strong#Pass9").success).toBe(true);
  });

  test("Google callback", () => {
    expect(parseGoogleCallback("faaps://auth/callback?code=a%2Bb#x")).toEqual({ code: "a+b", error: undefined });
    expect(parseGoogleCallback("faaps://auth/callback?error=account-disabled").error).toBe("account-disabled");
  });
});
