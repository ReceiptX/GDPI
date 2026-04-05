"use client";

import { Answers } from "@/types";

type Props = {
  answers: Answers;
  onChange: (answers: Answers) => void;
};

export default function QuestionnaireForm({ answers, onChange }: Props) {
  const set = (key: keyof Answers, value: string) => onChange({ ...answers, [key]: value });

  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-5 space-y-5">
      <div className="space-y-1">
        <p className="text-lg font-semibold text-white">Quick balance questions</p>
        <p className="text-sm leading-6 text-slate-300">
          Keep this simple. The best answers describe what the door does during travel, especially
          if one side lags, the opener seems strained, or the motion feels uneven.
        </p>
      </div>

      <Field label="1. What does the door do during travel?">
        <input
          className="field"
          value={answers.q1}
          onChange={(event) => set("q1", event.target.value)}
          placeholder="Example: hesitates going down, one side lags, opener sounds strained"
        />
      </Field>

      <Field label="2. Door width / setup">
        <select className="field" value={answers.q2} onChange={(event) => set("q2", event.target.value)}>
          <option value="single">Single door</option>
          <option value="double">Double door</option>
          <option value="unknown">Not sure</option>
        </select>
      </Field>

      <Field label="3. Approximate door age or last spring replacement">
        <input
          className="field"
          value={answers.q3}
          onChange={(event) => set("q3", event.target.value)}
          placeholder="Example: about 10 years old or springs changed 2 years ago"
        />
      </Field>

      <Field label="4. Any popping, snapping, grinding, or screeching sounds?">
        <select className="field" value={answers.q4} onChange={(event) => set("q4", event.target.value)}>
          <option value="unknown">Not sure</option>
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </Field>

      <Field label="5. Does one side hang lower or move unevenly?">
        <select className="field" value={answers.q5} onChange={(event) => set("q5", event.target.value)}>
          <option value="unknown">Not sure</option>
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </Field>

      <Field label="6. Does the opener hesitate, strain, or seem to hold the door level?">
        <select className="field" value={answers.q6} onChange={(event) => set("q6", event.target.value)}>
          <option value="unknown">Not sure</option>
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </Field>

      <Field label="7. If anyone already tried a halfway balance test, what happened?">
        <select className="field" value={answers.q7} onChange={(event) => set("q7", event.target.value)}>
          <option value="not_tested">Not tested</option>
          <option value="hovered">It hovered near halfway</option>
          <option value="drifted_down">It drifted or dropped down</option>
          <option value="rose_up">It rose upward</option>
          <option value="unsafe_to_test">It did not look safe to test</option>
        </select>
      </Field>

      <div className="rounded-[1.35rem] border border-white/10 bg-slate-900/50 p-4">
        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Safety note</p>
        <p className="mt-2 text-xs leading-5 text-emerald-300">
          Informational only. Do not adjust springs, torsion hardware, opener force settings, or
          safety sensors.
        </p>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-slate-200">{label}</span>
      {children}
    </label>
  );
}
