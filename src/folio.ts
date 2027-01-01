import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  IsString,
  Length,
  Matches,
  Min,
  IsOptional,
  IsInt,
  IsIn,
} from "class-validator";
import { Position, collection, analyse, remaining } from "./evidence";
export class Login {
  @IsIn(["curator", "examiner", "historian"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["open", "authorise", "record", "revise", "submit", "publish"])
  action!: string;
  @IsOptional() @IsString() test?: string;
  @IsOptional() @IsIn(["yes", "no", "blank"]) answer?: string;
  @IsOptional() @IsString() reason?: string;
}
export type State = Position & {
  phase: string;
  version: number;
  pending: string;
};
export function opening(): State {
  return {
    phase: "Sealed",
    version: 0,
    pending: "",
    budget: collection.budget,
    readings: [],
  };
}
export function validatePayload(c: Command) {
  const keys =
    c.action === "revise"
      ? ["test", "answer", "reason"]
      : c.action === "record"
        ? ["test", "answer"]
        : c.action === "authorise"
          ? ["test"]
          : [];
  for (const k of ["test", "answer", "reason"] as const)
    if (keys.includes(k) ? !c[k]?.trim() : c[k] !== undefined)
      throw new BadRequestException("Invalid action field " + k);
  if (c.test && !collection.tests.some((t) => t.id === c.test))
    throw new BadRequestException("Unknown inspection");
}
export function decide(before: State, c: Command, actor: string) {
  validatePayload(c);
  const role =
    c.action === "record" || c.action === "revise"
      ? "examiner"
      : c.action === "publish"
        ? "historian"
        : "curator";
  if (actor !== role) throw new ForbiddenException();
  if (c.version !== before.version)
    throw new ConflictException("Version conflict");
  const s = structuredClone(before);
  if (s.phase === "Sealed" && c.action === "open") s.phase = "Study";
  else if (s.phase === "Study" && c.action === "authorise") {
    const t = remaining(s).find((t) => t.id === c.test);
    if (!t || !analyse(s.readings).total)
      throw new ConflictException("Inspection unavailable");
    s.pending = t.id;
    s.budget -= t.cost;
    s.phase = "Pending";
  } else if (s.phase === "Pending" && c.action === "record") {
    if (
      !c.answer ||
      c.test !== s.pending ||
      (c.answer === "blank" && s.readings.some((r) => r.answer === "blank"))
    )
      throw new ConflictException("Check pending inspection");
    s.readings.push({ test: s.pending, answer: c.answer, revision: 1 });
    s.pending = "";
    s.phase = "Study";
  } else if (s.phase === "Study" && c.action === "revise") {
    const r = s.readings.find((x) => x.test === c.test);
    if (!r || !c.answer || !c.reason?.trim())
      throw new BadRequestException("Reading and reason required");
    if (r.answer === "blank" || c.answer === "blank" || r.answer === c.answer)
      throw new ConflictException("Flip a nonblank reading");
    r.answer = c.answer;
    r.revision++;
  } else if (c.action === "submit" && s.phase === "Study") s.phase = "Review";
  else if (c.action === "publish" && s.phase === "Review")
    s.phase = "Published";
  else throw new ConflictException("Action unavailable");
  s.version++;
  return s;
}
export function view(s: State) {
  const finding = analyse(s.readings);
  const cited = finding.proof
    ? finding.proof.minimum?.join(", ") || "opening cards"
    : finding.strongest.map((w) => w?.key).join(" and ");
  const label =
    s.phase === "Published"
      ? finding.verdict +
        ". " +
        (finding.verdict === "Conflict"
          ? "No reading fits "
          : finding.verdict === "Disputed"
            ? "Opposing arrangements survive in "
            : "The surviving text " +
              (finding.verdict === "Denied" ? "denies" : "affirms") +
              " the order under ") +
        cited +
        ". These depositions cannot establish what the queen actually did."
      : undefined;
  return {
    label,
    ...s,
    freePatches: [
      ...new Set(collection.tests.flatMap((t) => t.patches)),
    ].filter(
      (p) =>
        !collection.tests.some(
          (t) =>
            t.patches.includes(p) &&
            (s.pending === t.id || s.readings.some((r) => r.test === t.id)),
        ),
    ),
    available:
      s.pending || !finding.total || ["Published", "Review"].includes(s.phase)
        ? []
        : remaining(s).map((t) => t.id),
    finding,
  };
}
