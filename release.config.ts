/* 正式发版由 main / master 触发；版本号由 Conventional Commits 推导。 */
import type { GlobalConfig } from "semantic-release";

export default {
  branches: ["main", "master"],
  tagFormat: "v${version}",
  plugins: [
    ["@semantic-release/commit-analyzer", {
      releaseRules: [
        { scope: "slider", breaking: true, release: "minor" },
        { breaking: true, release: "major" },
        { type: "docs", release: "patch" },
        { type: "refactor", release: "patch" },
        { type: "build", release: "patch" },
        { type: "chore", release: "patch" },
        { type: "test", release: "patch" },
        { type: "ci", release: "patch" },
      ],
    }],
    "@semantic-release/release-notes-generator",
    "@semantic-release/npm",
    ["@semantic-release/git", {
      assets: ["package.json"],
      message: "chore(release): 发布 ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}",
    }],
    ["@semantic-release/github", { successComment: false, failComment: false, releasedLabels: false }],
  ],
} satisfies Partial<GlobalConfig>;
