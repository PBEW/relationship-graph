import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { PersonCombobox } from "@/components/admin/PersonCombobox";

const mocks = vi.hoisted(() => ({ listPeople: vi.fn(), createPerson: vi.fn(), onChange: vi.fn() }));

vi.mock("@/api/people", () => ({
  listPeople: mocks.listPeople,
  createPerson: mocks.createPerson,
  // Never called here: a new person's name comes from the seeded cache.
  getPersonProfile: vi.fn(),
}));

beforeAll(() => {
  // The popover and the list need these two, and jsdom has neither.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => vi.clearAllMocks());

/** Stands in for the search: nobody until a name is typed, then these people. */
function searchFinds(...names: string[]) {
  mocks.listPeople.mockImplementation(({ search }: { search?: string }) =>
    Promise.resolve({
      items: search ? names.map((name) => ({ id: name, display_name: name, nickname: null, avatar: null })) : [],
    }),
  );
}

function Picker({ allowCreate, excludeId }: { allowCreate?: boolean; excludeId?: string }) {
  const [value, setValue] = useState<string>();
  return (
    <PersonCombobox
      aria-label="กับใคร"
      allowCreate={allowCreate}
      excludeId={excludeId}
      value={value}
      onChange={(id) => {
        mocks.onChange(id);
        setValue(id);
      }}
    />
  );
}

async function typeInPicker(text: string, props: React.ComponentProps<typeof Picker>) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Picker {...props} />
    </QueryClientProvider>,
  );
  await userEvent.click(screen.getByRole("combobox", { name: "กับใคร" }));
  await userEvent.type(screen.getByPlaceholderText(/ค้นหา/), text);
}

const createOption = { name: /เป็นคนใหม่/ };

describe("PersonCombobox", () => {
  it("adds an unknown name once, even pressed twice, and picks the new person", async () => {
    searchFinds("บอสใหญ่");
    let finish!: (person: object) => void;
    mocks.createPerson.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await typeInPicker("บอส", { allowCreate: true });

    const add = await screen.findByRole("option", { name: 'เพิ่ม "บอส" เป็นคนใหม่' });
    await userEvent.click(add);
    await userEvent.click(add);
    finish({ id: "new-id", display_name: "บอส", avatar: null });

    await waitFor(() => expect(mocks.onChange).toHaveBeenCalledWith("new-id"));
    expect(mocks.createPerson).toHaveBeenCalledTimes(1);
    expect(mocks.createPerson).toHaveBeenCalledWith({ display_name: "บอส" });
    expect(screen.getByRole("combobox", { name: "กับใคร" })).toHaveTextContent("บอส");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("chooses the first option with Enter once the results arrive", async () => {
    searchFinds("บอสใหญ่");
    await typeInPicker("บอส", { allowCreate: true });
    await screen.findByRole("option", { name: /บอสใหญ่/ });
    await userEvent.keyboard("{Enter}");

    expect(mocks.onChange).toHaveBeenCalledWith("บอสใหญ่");
    expect(mocks.createPerson).not.toHaveBeenCalled();
  });

  it("does not offer a name someone already has, even someone left out of the list", async () => {
    searchFinds("Boss", "Boss Two");
    await typeInPicker("boss ", { allowCreate: true, excludeId: "Boss" });

    await screen.findByRole("option", { name: /Boss Two/ });
    expect(mocks.listPeople).toHaveBeenLastCalledWith({ search: "boss", per_page: 20 });
    expect(screen.queryByRole("option", createOption)).not.toBeInTheDocument();
  });

  it("only searches without allowCreate", async () => {
    searchFinds("บอสใหญ่");
    await typeInPicker("บอส", {});

    await screen.findByRole("option", { name: /บอสใหญ่/ });
    expect(screen.queryByRole("option", createOption)).not.toBeInTheDocument();
  });
});
