import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RelationshipFormDialog } from "@/components/admin/RelationshipFormDialog";
import type { Relationship } from "@/types";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  ME: "11111111-1111-4111-8111-111111111111",
  ANN: "22222222-2222-4222-8222-222222222222",
  FRIEND: "33333333-3333-4333-8333-333333333333",
  DATING: "44444444-4444-4444-8444-444444444444",
}));
const { ME, ANN, FRIEND, DATING } = mocks;

vi.mock("@/hooks/useRelationshipMutations", () => ({
  useCreateRelationship: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRelationship: () => ({ mutateAsync: mocks.update, isPending: false }),
}));
vi.mock("@/hooks/useRelationshipTypes", () => ({
  useRelationshipTypes: () => ({
    data: [
      { id: mocks.FRIEND, name: "เพื่อน", color: "#06B6D4", icon: "users", description: null },
      { id: mocks.DATING, name: "เป็นแฟนกัน", color: "#EC4899", icon: "heart", description: null },
    ],
  }),
}));
vi.mock("@/api/people", () => ({
  listPeople: vi.fn(),
  getPersonProfile: (id: string) =>
    Promise.resolve({ person: { id, display_name: id === mocks.ANN ? "แอน" : "ฉัน" } }),
}));

// Recorded with the person whose profile is open on side B.
const relationship = {
  id: "rel",
  person_a_id: ANN,
  person_b_id: ME,
  relationship_type_id: FRIEND,
  status: "ended",
  start_date: "2024-03-12",
  end_date: "2024-05-01",
  note: null,
} as Relationship;

function renderEditing() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RelationshipFormDialog
        open
        onOpenChange={() => {}}
        relationship={relationship}
        person={{ id: ME, display_name: "ฉัน" }}
      />
    </QueryClientProvider>,
  );
}

const save = () => userEvent.click(screen.getByRole("button", { name: "บันทึกการแก้ไข" }));

beforeEach(() => mocks.update.mockReset());

describe("RelationshipFormDialog opened from one person", () => {
  it("asks only for the other side, and saves the sides as they were stored", async () => {
    renderEditing();

    expect(screen.getByRole("heading", { name: "แก้ไขความสัมพันธ์ของ ฉัน" })).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "กับใคร" })).toHaveTextContent("แอน"));

    await userEvent.click(screen.getByRole("radio", { name: "เป็นแฟนกัน" }));
    await save();

    expect(mocks.update).toHaveBeenCalledWith({
      id: "rel",
      input: {
        person_a_id: ANN,
        person_b_id: ME,
        relationship_type_id: DATING,
        status: "ended",
        start_date: "2024-03-12",
        end_date: "2024-05-01",
        note: null,
      },
    });
  });

  it("sends no end date once it is ongoing again, even a hidden one before the start", async () => {
    renderEditing();
    fireEvent.change(screen.getByLabelText("จบเมื่อไหร่ (ไม่บังคับ)"), { target: { value: "2020-01-01" } });

    await userEvent.click(screen.getByRole("radio", { name: "ยังเป็นอยู่" }));
    expect(screen.queryByLabelText("จบเมื่อไหร่ (ไม่บังคับ)")).not.toBeInTheDocument();
    await save();

    expect(mocks.update).toHaveBeenCalledWith({
      id: "rel",
      input: expect.objectContaining({ status: "active", end_date: null }),
    });
  });
});
