/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  preset: "ts-jest", // Use ts-jest preset
  testEnvironment: "node", // Set the test environment to Node.js
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {}], // Transform TypeScript files using ts-jest
  },
  transformIgnorePatterns: [
    "/node_modules/(?!s-common|s-api)/", // Allow Jest to process specific dependencies
  ],
  modulePathIgnorePatterns: ["<rootDir>/dist/"], // Ignore the dist directory
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"], // Supported file extensions
};