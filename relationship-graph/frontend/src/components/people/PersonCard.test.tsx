import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { PersonCard } from "@/components/people/PersonCard";
import type { Person } from "@/types";

function renderCard(relationship_count?: number) {
  const person = { id: "ann", display_name: "แอน", avatar: null, relationship_count } as Person;
  render(
    <MemoryRouter>
      <PersonCard person={person} />
    </MemoryRouter>,
  );
}

describe("PersonCard", () => {
  it.each([
    [3, "3 ความสัมพันธ์"],
    [0, "ยังไม่มีความสัมพันธ์"],
  ])("says how many relationships someone has (%i)", (count, line) => {
    renderCard(count);
    expect(screen.getByText(line)).toBeInTheDocument();
  });

  it("says nothing when the API sends no count", () => {
    renderCard();
    expect(screen.queryByText(/ความสัมพันธ์/)).not.toBeInTheDocument();
  });
});
