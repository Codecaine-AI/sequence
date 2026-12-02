import { Schema } from "effect"

export const ProgramError = Schema.Struct({
  line: Schema.mutableKey(Schema.Number),
  message: Schema.mutableKey(Schema.String)
})
export type ProgramError = typeof ProgramError.Type

/** The program's parse verdict: pending while typing, then valid or error. */
export const ParseState = Schema.Literals(["valid", "pending", "error"])
export type ParseState = typeof ParseState.Type
