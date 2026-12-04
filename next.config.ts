import { realpathSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { NextConfig } from "next";

/**
 * Turbopack will not load a file from outside its root, and it resolves the Tailwind CSS
 * loader through `node_modules`. A git worktree can share one `node_modules` through a
 * symlink (`node_modules -> ../../backit/node_modules`), so the loader's real path sits above
 * the project and Turbopack refuses it: "webpack loader path … is outside configured roots".
 *
 * When the real `node_modules` is outside the project, the root becomes the deepest directory
 * that contains both. With a local `node_modules` (a normal checkout, or CI) this returns the
 * project itself, which is Next's default, so nothing changes where it is not needed.
 */
function turbopackRoot(): string {
  const project = resolve(process.cwd());
  let modules: string;
  try {
    modules = realpathSync(join(project, "node_modules"));
  } catch {
    return project;
  }
  if (!relative(project, modules).startsWith("..")) return project;

  const projectParts = project.split("/").filter(Boolean);
  const moduleParts = modules.split("/").filter(Boolean);
  let shared = 0;
  while (shared < projectParts.length && shared < moduleParts.length && projectParts[shared] === moduleParts[shared]) {
    shared += 1;
  }
  return `/${projectParts.slice(0, shared).join("/")}` || "/";
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: turbopackRoot(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
