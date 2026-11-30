import { useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { renameDraft, type StudioDraft } from "@/shared/draft-store";
import "./styles.css";

export type TitleInputProps = {
  draft: StudioDraft;
  onSaveFailed: () => void;
  /** The draft was renamed in the store. */
  onRenamed: () => void;
};

/**
 * The editable draft title in the topbar h1. Blur or Enter commits a
 * non-empty new title; Escape, or an empty title, restores the saved one.
 */
export function TitleInput({ draft, onSaveFailed, onRenamed }: TitleInputProps) {
  const [titleInput, setTitleInput] = useState(draft.title);
  const titleValueRef = useRef(draft.title);
  const savedTitleRef = useRef(draft.title);

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    titleValueRef.current = event.currentTarget.value;
    setTitleInput(event.currentTarget.value);
  };

  const commitTitle = () => {
    const trimmed = titleValueRef.current.trim();
    if (!trimmed || trimmed === savedTitleRef.current) {
      titleValueRef.current = savedTitleRef.current;
      setTitleInput(savedTitleRef.current);
      return;
    }
    if (!renameDraft(draft, trimmed)) {
      onSaveFailed();
      return;
    }
    savedTitleRef.current = trimmed;
    titleValueRef.current = trimmed;
    setTitleInput(trimmed);
    onRenamed();
  };

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      titleValueRef.current = savedTitleRef.current;
      setTitleInput(savedTitleRef.current);
      event.currentTarget.blur();
    }
  };

  return (
    <input
      className="title-input"
      value={titleInput}
      aria-label="Draft title"
      spellCheck={false}
      onChange={handleTitleChange}
      onBlur={commitTitle}
      onKeyDown={handleTitleKeyDown}
    />
  );
}
