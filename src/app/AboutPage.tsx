import {
  CheckIcon,
  ExternalLinkIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { useEffect } from "react";

import pdfEditorScreenshotDark from "@/assets/images/pdf-editor-screenshot-dark.png";
import pdfEditorScreenshotLight from "@/assets/images/pdf-editor-screenshot-light.png";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/ui/custom-icons";
import { Tooltip } from "@/components/ui/tooltip";
import {
  useEditorPreferences,
  useResolvedEditorTheme,
} from "@/features/editor/hooks/useEditorPreferences";
import type { EditorThemeName } from "@/features/editor/lib/editor-preferences";

const githubUrl = "https://github.com/kototok903/pdf-editor";
const themeNames: EditorThemeName[] = ["system", "light", "dark"];
const themeLabels: Record<EditorThemeName, string> = {
  dark: "Dark",
  light: "Light",
  system: "System",
};
const features = [
  {
    title: "Edit content",
    description:
      "Add text, images, signatures, marks, and whiteout; fill interactive forms.",
  },
  {
    title: "Work with pages",
    description:
      "Merge documents; rearrange, rotate, duplicate, or delete pages in bulk.",
  },
  {
    title: "Compress PDFs",
    description:
      "Choose lossless optimization or multiple lossy compression levels.",
  },
  {
    title: "Stay private",
    description: "Your documents remain on your device.",
  },
] as const;

export function AboutPage() {
  const [editorPreferences, setEditorPreferences] = useEditorPreferences();
  const resolvedThemeName = useResolvedEditorTheme(editorPreferences.themeName);
  const isDark = resolvedThemeName === "dark";
  const nextThemeName = getNextThemeName(editorPreferences.themeName);
  const themeTooltip = `Toggle theme: ${themeLabels[editorPreferences.themeName]} to ${themeLabels[nextThemeName]}`;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  return (
    <div className="h-screen overflow-y-auto overflow-x-hidden bg-background text-foreground">
      <header className="border-b border-border bg-toolbar">
        <div className="mx-auto flex h-12 w-full max-w-7xl items-center justify-between gap-1.5 px-2.5">
          <a
            className="inline-flex items-center gap-2.5 text-sm font-semibold"
            href="/"
          >
            <img
              alt=""
              className="size-7.5 rounded-lg border border-border"
              src="/favicon.svg"
            />
            PDF Editor
          </a>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="toolbar">
              <a href={githubUrl} rel="noreferrer" target="_blank">
                <GithubIcon aria-hidden="true" />
                GitHub
                <ExternalLinkIcon aria-hidden="true" />
              </a>
            </Button>
            <Button asChild size="sm" variant="toolbar-active">
              <a href="/">Open editor</a>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(20rem,0.82fr)_minmax(31rem,1.18fr)] lg:gap-16 lg:px-8 lg:py-18">
          <div>
            <h1 className="max-w-xl text-5xl leading-[0.98] font-semibold tracking-[-0.052em] sm:text-6xl lg:text-7xl">
              PDF editing that stays on your device.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Add text, images, signatures, and marks. Fill forms, merge and
              organize pages, compress PDFs, and download the result—all from
              your browser.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-2">
              <Button asChild className="h-9">
                <a href="/">Open a PDF</a>
              </Button>
              <Button asChild className="h-9" variant="secondary">
                <a href={githubUrl} rel="noreferrer" target="_blank">
                  <GithubIcon aria-hidden="true" />
                  View source on GitHub
                  <ExternalLinkIcon aria-hidden="true" />
                </a>
              </Button>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
              {["No account", "Processed locally", "MIT licensed"].map(
                (label) => (
                  <span
                    className="inline-flex items-center gap-1.5"
                    key={label}
                  >
                    <CheckIcon
                      aria-hidden="true"
                      className="size-3.5 text-primary"
                      strokeWidth={3}
                    />
                    {label}
                  </span>
                ),
              )}
            </div>
          </div>

          <div className="relative min-w-0">
            <div
              aria-hidden="true"
              className="absolute inset-[10%_-5%_-7%_8%] rounded-full bg-primary/15 blur-3xl"
            />
            <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-page">
              <div
                aria-hidden="true"
                className="flex h-8 items-center gap-1.5 border-b border-border bg-toolbar px-3"
              >
                <span className="size-1.5 rounded-full bg-border" />
                <span className="size-1.5 rounded-full bg-border" />
                <span className="size-1.5 rounded-full bg-border" />
              </div>
              <img
                alt="PDF Editor open with page thumbnails, editing tools, and search results"
                className="aspect-[1.436] w-full object-cover"
                src={
                  isDark ? pdfEditorScreenshotDark : pdfEditorScreenshotLight
                }
              />
            </div>
          </div>
        </section>

        <section
          aria-label="Features"
          className="mx-auto grid w-[calc(100%-2rem)] max-w-7xl grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:w-[calc(100%-3rem)] sm:grid-cols-2 lg:w-[calc(100%-4rem)] lg:grid-cols-4"
        >
          {features.map((feature) => (
            <article className="min-h-26 bg-card p-5" key={feature.title}>
              <h2 className="text-sm font-semibold">{feature.title}</h2>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {feature.description}
              </p>
            </article>
          ))}
        </section>

        <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>© 2026 kototok903</span>
          <div className="flex items-center gap-1">
            <Tooltip side="top" tooltip={themeTooltip}>
              <Button
                aria-label={themeTooltip}
                onClick={() => {
                  setEditorPreferences((preferences) => ({
                    ...preferences,
                    themeName: getNextThemeName(preferences.themeName),
                  }));
                }}
                size="icon"
                type="button"
                variant="ghost"
              >
                <ThemeIcon themeName={editorPreferences.themeName} />
              </Button>
            </Tooltip>
            <Tooltip side="top" tooltip="Open GitHub">
              <Button asChild size="icon" variant="ghost">
                <a
                  aria-label="View source on GitHub"
                  href={githubUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  <GithubIcon aria-hidden="true" />
                </a>
              </Button>
            </Tooltip>
          </div>
        </footer>
      </main>
    </div>
  );
}

function getNextThemeName(themeName: EditorThemeName): EditorThemeName {
  const currentThemeIndex = themeNames.indexOf(themeName);

  return themeNames[(currentThemeIndex + 1) % themeNames.length];
}

function ThemeIcon({ themeName }: { themeName: EditorThemeName }) {
  if (themeName === "light") {
    return <SunIcon aria-hidden="true" />;
  }

  if (themeName === "dark") {
    return <MoonIcon aria-hidden="true" />;
  }

  return <MonitorIcon aria-hidden="true" />;
}
