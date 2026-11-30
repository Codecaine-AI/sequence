import {
  applySequenceOperations,
  parseSequenceProgram,
  serializeSequenceProgram,
  type SequenceDocument,
} from "@codecaine-ai/sequence";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { ParseState, ProgramError } from "./types";
import { errorsFromOperation } from "./utils";

/**
 * The program text and its parse. Debounced: pending immediately, verdict
 * after 150ms of quiet. A valid program becomes the document through
 * replaceDocument; the last valid document keeps rendering while the program
 * has errors.
 */
export function useProgram(
  initialDocument: SequenceDocument,
  docRef: RefObject<SequenceDocument>,
  replaceDocument: (nextDocument: SequenceDocument, leaving?: boolean) => void,
): {
  program: string;
  setProgram: (program: string) => void;
  errors: ProgramError[];
  parseState: ParseState;
  formatProgram: () => void;
} {
  const [program, setProgramText] = useState(() =>
    serializeSequenceProgram(initialDocument),
  );
  const [errors, setErrors] = useState<ProgramError[]>([]);
  const [parseState, setParseState] = useState<ParseState>("valid");

  const pending = useRef<((leaving: boolean) => void) | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const setProgram = (text: string) => {
    setProgramText(text);
    setParseState("pending");
    window.clearTimeout(timer.current);
    pending.current = (leaving) => {
      pending.current = null;
      window.clearTimeout(timer.current);
      const parsed = parseSequenceProgram(text);
      if (!parsed.ok) {
        if (!leaving) {
          setErrors(parsed.errors);
          setParseState("error");
        }
        return;
      }
      const applied = applySequenceOperations(docRef.current, [
        { type: "setProgram", program: text },
      ]);
      if (!applied.ok) {
        if (!leaving) {
          setErrors(errorsFromOperation(applied.errors));
          setParseState("error");
        }
        return;
      }
      if (!leaving) {
        setErrors([]);
        setParseState("valid");
      }
      replaceDocument(applied.document, leaving);
    };
    timer.current = window.setTimeout(() => pending.current?.(false), 150);
  };

  useEffect(() => {
    const flushPage = () => pending.current?.(false);
    window.addEventListener("pagehide", flushPage);
    return () => {
      window.removeEventListener("pagehide", flushPage);
      pending.current?.(true);
    };
  }, []);

  const formatProgram = () => {
    const parsed = parseSequenceProgram(program);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setParseState("error");
      return;
    }
    setErrors([]);
    setParseState("valid");
    setProgram(serializeSequenceProgram(parsed.document));
  };

  return { program, setProgram, errors, parseState, formatProgram };
}
