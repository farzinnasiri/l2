import { BookOpen, Headphones, Languages, Mic, PenLine } from "lucide-react";
import { EXAM_SECTIONS, type ExamSection } from "../model";

export const SECTION_ICONS = {
  language: Languages,
  reading: BookOpen,
  listening: Headphones,
  writing: PenLine,
  speaking: Mic,
};
export function sectionLabel(section: ExamSection) {
  return section === "language"
    ? "Language"
    : EXAM_SECTIONS.find((item) => item.id === section)!.label;
}

export function ExaminationSections({
  current,
  onSelect,
  disabled,
}: {
  current: ExamSection;
  onSelect: (section: ExamSection) => void;
  disabled: boolean;
}) {
  return (
    <nav
      aria-label="Examination sections"
      className="mx-auto grid max-w-3xl grid-cols-5 px-2 sm:px-6"
    >
      {EXAM_SECTIONS.map((section) => {
        const Icon = SECTION_ICONS[section.id];
        const active = current === section.id;
        return (
          <button
            key={section.id}
            type="button"
            disabled={disabled}
            aria-current={active ? "step" : undefined}
            onClick={() => onSelect(section.id)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 border-b-2 px-1 py-2 text-[10px] transition-colors sm:flex-row sm:gap-2 sm:text-xs ${active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="size-4" />
            <span>{sectionLabel(section.id)}</span>
          </button>
        );
      })}
    </nav>
  );
}
