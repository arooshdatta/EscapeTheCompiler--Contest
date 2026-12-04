import { useMemo } from "react";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";

import { cn } from "@/lib/cn";
import type { SupportedLanguage } from "@/types/api";

const LANG_OPTIONS: { id: SupportedLanguage; label: string }[] = [
  { id: "javascript", label: "JavaScript (ES2024)" },
  { id: "python", label: "Python 3" },
  { id: "cpp", label: "C++17" },
  { id: "java", label: "Java" },
];

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  readOnly?: boolean;
  className?: string;
  height?: string;
  language?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
}

export function CodeEditor({
  value,
  onChange,
  onRun,
  readOnly = false,
  className,
  height = "min(60vh, 520px)",
  language = "javascript",
  onLanguageChange,
}: CodeEditorProps) {
  const extensions = useMemo(() => {
    let langExt;
    if (language === "python") langExt = python();
    else if (language === "cpp") langExt = cpp();
    else if (language === "java") langExt = java();
    else langExt = javascript();

    return [
      langExt,
      EditorView.lineWrapping,
      ...(onRun
        ? [
            Prec.highest(
              keymap.of([
                {
                  key: "Mod-Enter",
                  run: () => {
                    onRun();
                    return true;
                  },
                },
              ]),
            ),
        ]
        : []),
    ];
  }, [language, onRun]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-line bg-inset font-mono text-[13.5px] transition-all focus-within:border-accent/50 focus-within:ring-1 focus-within:ring-accent/20",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-elevated/70 px-3 py-2.5 text-xs sm:px-4">
        {onLanguageChange && !readOnly ? (
          <div className="flex items-center gap-2">
            <span className="mono-label text-faint">LANGUAGE:</span>
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="rounded-md border border-line bg-inset px-2.5 py-1 font-mono text-xs text-ink focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender"
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className="mono-label text-faint">
            {LANG_OPTIONS.find((l) => l.id === language)?.label.toUpperCase() ?? language.toUpperCase()}
          </span>
        )}
        <span className="hidden items-center gap-1 text-[10px] text-faint sm:inline-flex">
          Press <kbd className="rounded-sm border border-line bg-inset px-1.5 py-0.5 font-mono text-[10px] text-lavender">Ctrl / Cmd + Enter</kbd> to run
        </span>
      </div>
      <CodeMirror
        value={value}
        height={height}
        theme="dark"
        extensions={extensions}
        onChange={onChange}
        readOnly={readOnly}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLineGutter: true,
          highlightActiveLine: true,
          foldGutter: false,
          bracketMatching: true,
          closeBrackets: true,
          autocompletion: true,
          indentOnInput: true,
        }}
      />
    </div>
  );
}
