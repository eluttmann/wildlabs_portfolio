"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { projectBySlug } from "@/content/projects";
import type { WorldProgress, WorldStatus } from "./SplatWorldScene";
import { markLoad } from "./loadMarks";
import { ProjectWindow } from "./ProjectWindow";
import { RESET_VIEW_EVENT } from "./ResetViewButton";
import { WorldCredit } from "./WorldCredit";
import { WorldOpening } from "./WorldOpening";
import type { SplatWorld } from "./worlds";

const SplatWorldScene = dynamic(() => import("./SplatWorldScene"), { ssr: false });

const STATUS_COPY: Record<WorldStatus, string | null> = {
  loading: "Loading world",
  ready: null,
  error: "This world isn't available here yet",
};

/**
 * Full-screen splat world with its project cards; the label stays in the gallery frame, outside the image. Picking a
 * card flies the camera up to it, then opens the project's window; closing it flies the camera back. Children overlay
 * the world.
 */
export function SplatWorldView({ world, children }: { world: SplatWorld; children?: ReactNode }) {
  const [status, setStatus] = useState<WorldStatus>("loading");
  const [progress, setProgress] = useState<WorldProgress>({ splats: 0, backdrop: 0 });
  const report = useCallback((p: Partial<WorldProgress>) => setProgress((prev) => ({ ...prev, ...p })), []);
  // The cards have painted their images: the opening can fade into a world that's complete.
  const [portalsReady, setPortalsReady] = useState(false);
  const portals = useCallback(() => setPortalsReady(true), []);
  const markMoved = useCallback(() => markLoad("moved"), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // With the opening on screen, loading needs no words of its own.
  const message = status === "loading" && world.opening ? null : STATUS_COPY[status];
  const loaded = status === "ready" && portalsReady;
  const [openingUp, setOpeningUp] = useState(!!world.opening);
  const openingGone = useCallback(() => setOpeningUp(false), []);
  const project = open ? projectBySlug[open] : null;

  const select = useCallback((slug: string) => setSelected((s) => s ?? slug), []);
  const arrive = useCallback((slug: string) => setOpen(slug), []);
  const close = useCallback(() => {
    setOpen(null);
    setSelected(null);
  }, []);

  // The logo in the 3D top bar: close any open project and fly back to the starting viewpoint.
  const [resetSignal, setResetSignal] = useState(0);
  useEffect(() => {
    const reset = () => {
      setOpen(null);
      setSelected(null);
      setResetSignal((n) => n + 1);
    };
    window.addEventListener(RESET_VIEW_EVENT, reset);
    return () => window.removeEventListener(RESET_VIEW_EVENT, reset);
  }, []);

  return (
    // Dragging to look around must never highlight the headline or footer, so the world is unselectable; the opened
    // project window opts back in, so its text highlights like a project page. `data-opening` turns the top bar ink
    // while the white opening is up (src/app/world/page.tsx).
    <main data-opening={openingUp ? "" : undefined} className="group fixed inset-0 bg-gallery select-none">
      <SplatWorldScene
        world={world}
        onStatus={setStatus}
        onProgress={report}
        onPortalsReady={portals}
        selected={selected}
        onSelect={select}
        onArrive={arrive}
        resetSignal={resetSignal}
        onMoved={markMoved}
      />
      {message && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-[11px] uppercase tracking-[0.16em] text-ink-3">
          {message}
        </div>
      )}
      {/* The footer: where you are, and which world model rendered it. Phones stack the two lines on one left edge;
          wider screens split them to the corners on a shared baseline. Both clear the iPhone home indicator. */}
      <footer className="pointer-events-none absolute inset-x-[max(16px,env(safe-area-inset-left))] bottom-[max(16px,env(safe-area-inset-bottom))] flex flex-col items-start gap-2 text-paper text-shadow-sm tablet:flex-row tablet:items-end tablet:justify-between">
        <p className="text-[11px] leading-none tracking-[0.14em] uppercase">{world.label}</p>
        {world.renderedBy && <WorldCredit provider={world.renderedBy} />}
      </footer>
      {/* The cards are drawn in WebGL; screen-reader and keyboard visitors open the same projects from this list. */}
      <nav aria-label="Projects" className="sr-only">
        <ul>
          {world.cards.map(({ slug }) => {
            const p = projectBySlug[slug];
            return p ? (
              <li key={slug}>
                <button type="button" onClick={() => select(slug)}>
                  {p.cardTitle ?? p.title}
                </button>
              </li>
            ) : null;
          })}
        </ul>
      </nav>
      {/* Over the footer, under the top bar (children), which turns ink while the opening is up. */}
      {world.opening && (
        <WorldOpening loaded={loaded} worldReady={status === "ready"} failed={status === "error"} progress={progress} onGone={openingGone} />
      )}
      {children}
      {project && <ProjectWindow key={project.slug} project={project} onClose={close} />}
    </main>
  );
}
