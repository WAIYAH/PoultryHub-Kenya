import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SortState } from "../lib/list-params";
import { DataTable, type DataTableColumn, type DataTableProps } from "./data-table";

interface Row {
  id: string;
  name: string;
  total: number;
}

const ROWS: Row[] = [
  { id: "PH1", name: "Wanjiru", total: 1200 },
  { id: "PH2", name: "Otieno", total: 450 },
  { id: "PH3", name: "Akinyi", total: 3000 },
];

const COLUMNS: DataTableColumn<Row>[] = [
  { id: "order", header: "Order", cell: (row) => row.id, card: "title" },
  { id: "customer", header: "Customer", cell: (row) => row.name },
  {
    id: "total",
    header: "Total",
    cell: (row) => `KSh ${row.total}`,
    sortable: true,
    firstSort: "desc",
    align: "end",
    card: "aside",
  },
];

function Harness(props: Partial<DataTableProps<Row>> & { onSort?: (sort: SortState) => void }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  return (
    <MemoryRouter>
      <DataTable
        caption="Orders"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        rowLabel={(row) => `order ${row.id}`}
        rowHref={(row) => `/admin/orders/${row.id}`}
        status="success"
        empty={<p>No orders</p>}
        sort={null}
        onSortChange={props.onSort}
        selection={{ selected, onChange: setSelected }}
        {...props}
      />
    </MemoryRouter>
  );
}

/** Makes `useIsDesktop()` see a phone. */
function emulatePhone() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe("DataTable", () => {
  it("renders a captioned table with linked titles", () => {
    render(<Harness />);
    const table = screen.getByRole("table", { name: "Orders" });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByRole("link", { name: "PH2" })).toHaveAttribute("href", "/admin/orders/PH2");
  });

  it("starts sorting in the column's first direction, then toggles", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const { rerender } = render(<Harness onSort={onSort} />);
    await user.click(screen.getByRole("button", { name: "Total" }));
    expect(onSort).toHaveBeenLastCalledWith({ id: "total", dir: "desc" });

    rerender(<Harness onSort={onSort} sort={{ id: "total", dir: "desc" }} />);
    expect(screen.getByRole("columnheader", { name: "Total" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await user.click(screen.getByRole("button", { name: "Total" }));
    expect(onSort).toHaveBeenLastCalledWith({ id: "total", dir: "asc" });
  });

  it("selects rows, shows a partial page selection, and selects or clears the page", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const all = screen.getByRole("checkbox", { name: "Select all rows on this page" });

    await user.click(screen.getByRole("checkbox", { name: "Select order PH2" }));
    expect(all).toHaveAttribute("data-state", "indeterminate");

    await user.click(all);
    for (const row of ROWS) {
      expect(screen.getByRole("checkbox", { name: `Select order ${row.id}` })).toBeChecked();
    }
    await user.click(all);
    expect(screen.getByRole("checkbox", { name: "Select order PH1" })).not.toBeChecked();
  });

  it("shows cards with a sort menu on phones", async () => {
    emulatePhone();
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(<Harness onSort={onSort} />);

    expect(screen.queryByRole("table")).toBeNull();
    const list = screen.getByRole("list", { name: "Orders" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getAllByText("Customer", { selector: "dt" })).toHaveLength(3);

    await user.selectOptions(screen.getByLabelText("Sort"), "total:desc");
    expect(onSort).toHaveBeenLastCalledWith({ id: "total", dir: "desc" });
  });

  it("shows the empty state for a loaded page without rows", () => {
    render(<Harness rows={[]} />);
    expect(screen.getByText("No orders")).toBeDefined();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("offers a retry when loading fails", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<Harness status="error" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load the orders");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("marks the table busy with placeholder rows while loading", () => {
    render(<Harness status="pending" rows={undefined} skeletonRows={4} />);
    const table = screen.getByRole("table", { name: "Orders" });
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(within(table).getAllByRole("row")).toHaveLength(5);
  });
});
