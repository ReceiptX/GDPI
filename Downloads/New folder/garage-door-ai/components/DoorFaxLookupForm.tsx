"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function DoorFaxLookupForm() {
  const router = useRouter();
  const [doorNumber, setDoorNumber] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = doorNumber.trim().toUpperCase();
    if (!normalized) {
      setError("Enter a Door Fax number to open the record.");
      return;
    }
    setError("");
    router.push(`/door-fax/${encodeURIComponent(normalized)}`);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className="field flex-1 px-4 py-3 text-base"
          value={doorNumber}
          onChange={(event) => setDoorNumber(event.target.value)}
          placeholder="Enter Door Fax number, for example GGD-12345678-1234"
        />
        <button type="submit" className="btn btn-primary px-5 py-3">
          Open Record
        </button>
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
    </form>
  );
}
