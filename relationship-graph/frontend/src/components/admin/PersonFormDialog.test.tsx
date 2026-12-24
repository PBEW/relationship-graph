import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PersonFormDialog } from "@/components/admin/PersonFormDialog";

const mocks = vi.hoisted(() => ({ createPerson: vi.fn(), uploadAvatar: vi.fn(), toastError: vi.fn() }));

vi.mock("@/api/people", () => ({
  createPerson: mocks.createPerson,
  uploadAvatar: mocks.uploadAvatar,
  updatePerson: vi.fn(),
  deletePerson: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.toastError } }));

describe("PersonFormDialog", () => {
  it("closes after adding someone whose picture fails to upload, so they can't be added twice", async () => {
    URL.createObjectURL = vi.fn(() => "blob:preview");
    mocks.createPerson.mockResolvedValue({ id: "new-id" });
    mocks.uploadAvatar.mockRejectedValue(new Error("upload failed"));
    const onOpenChange = vi.fn();
    const onCreated = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PersonFormDialog open onOpenChange={onOpenChange} person={null} onCreated={onCreated} />
      </QueryClientProvider>,
    );

    await userEvent.type(screen.getByLabelText(/ชื่อที่แสดง/), "แอน");
    await userEvent.upload(screen.getByLabelText("เลือกรูป"), new File(["x"], "me.png", { type: "image/png" }));
    await userEvent.click(screen.getByRole("button", { name: "เพิ่มคนนี้" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(mocks.createPerson).toHaveBeenCalledTimes(1);
    expect(mocks.uploadAvatar).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledWith("new-id");
    expect(mocks.toastError).toHaveBeenCalledWith(
      "เพิ่มคนแล้ว แต่อัปโหลดรูปไม่สำเร็จ ลองใส่รูปใหม่จากหน้าแก้ไขข้อมูล",
    );
  });
});
