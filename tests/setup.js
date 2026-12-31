process.env.EXPO_PUBLIC_API_BASE_URL = "http://localhost:8081/api/";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
