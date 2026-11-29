// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { useEffect, useState } from "react";
import "./TableContent.scss";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import Button from "../../../atoms/Button";
import {
  CaretUpDown,
  Envelope,
  PencilSimpleLine,
  Trash,
} from "@phosphor-icons/react";
import { formatDate } from "../../../../utils/global";
import { deleteSubscriber } from "../../../../utils/subscribers";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useDashboardUser } from "@/context/DashboardUserContext";
import {
  formatDateTimeInTimeZone,
  getScheduleStatus,
  ZAGREB_TIME_ZONE,
} from "@/utils/articleSchedule";

const TableContent = ({ data, type }) => {
  const [sorting, setSorting] = useState([]);
  const [tableData, setTableData] = useState(data || []);
  const columnHelper = createColumnHelper();
  const router = useRouter();
  const { isAdmin } = useDashboardUser();

  useEffect(() => {
    setTableData(data || []);
  }, [data]);

  const handleEdit = async (id: number | string) => {
    if (type === "country") {
      router.push(`/admin/drzave/uredi/${id}`);
    } else if (type === "place") {
      router.push(`/admin/mjesta/uredi/${id}`);
    } else if (type === "article") {
      router.push(`/admin/clanci/uredi/${id}`);
    }
  };

  const handleDeleteSubscriber = async (id: number) => {
    const previousTableData = tableData;

    try {
      setTableData((currentData) =>
        currentData.filter((subscriber) => subscriber.id !== id),
      );

      await deleteSubscriber(id);
    } catch (error) {
      console.error("Error deleting subscriber:", error);

      setTableData(previousTableData);
    }
  };

  let columns;

  if (type === "country") {
    columns = [
      columnHelper.accessor("name", {
        header: () => "Naziv",
        cell: (info) => info.getValue(),
      }),
      columnHelper.accessor("articleCount", {
        header: () => "Broj članaka",
        cell: (info) => info.renderValue(),
      }),
      columnHelper.display({
        id: "actions",
        cell: (row) => (
          <Button
            edit
            onClick={() => handleEdit(row.row.original.name.toLowerCase())}
          >
            <PencilSimpleLine size={16} color="#333333" />
          </Button>
        ),
      }),
    ];
  } else if (type === "place") {
    columns = [
      columnHelper.accessor("name", {
        header: () => "Naziv",
        cell: (info) => info.getValue(),
      }),
      columnHelper.accessor((row) => row.country?.name ?? "-", {
        id: "countryName",
        header: () => "Država",
        cell: (info) => info.getValue(),
      }),
      columnHelper.display({
        id: "actions",
        cell: (row) => (
          <Button
            edit
            onClick={() => handleEdit(row.row.original.name.toLowerCase())}
          >
            <PencilSimpleLine size={16} color="#333333" />
          </Button>
        ),
      }),
    ];
  } else if (type === "article") {
    columns = [
      columnHelper.accessor("title", {
        header: () => "Naslov",
        cell: (info) => info.getValue(),
      }),
      columnHelper.accessor((row) => row.article_type?.name ?? "-", {
        id: "articleTypeName",
        header: () => "Tip",
        cell: (info) => info.getValue(),
      }),
      columnHelper.accessor("date_written", {
        header: () => "Datum",
        cell: (info) => formatDate(info.renderValue()),
      }),
      columnHelper.display({
        id: "schedule",
        header: () => "Status",
        cell: (row) => {
          const status = getScheduleStatus(row.row.original);

          return (
            <div className="article-schedule-cell">
              <span className={`article-schedule-badge ${status.className}`}>
                {status.label}
              </span>
              {status.date && (
                <small>
                  {formatDateTimeInTimeZone(status.date, ZAGREB_TIME_ZONE)}
                </small>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor((row) => row.country?.name ?? "-", {
        id: "countryName",
        header: () => "Država",
        cell: (info) => info.getValue(),
      }),
      columnHelper.display({
        id: "actions",
        cell: (row) => (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Button edit onClick={() => handleEdit(row.row.original.id)}>
              <PencilSimpleLine size={16} color="#333333" />
            </Button>
            {isAdmin &&
              getScheduleStatus(row.row.original).className === "published" && (
                <Link
                  href={`/admin/clanci/newsletter/${row.row.original.id}`}
                  className="button button-fit button-edit"
                  aria-label="Pregled newslettera"
                  title="Pregled newslettera"
                >
                  <Envelope size={16} color="#333333" aria-hidden="true" />
                </Link>
              )}
          </div>
        ),
      }),
    ];
  } else if (type === "subscribers") {
    columns = [
      columnHelper.accessor("id", {
        header: () => "ID",
        cell: (info) => info.getValue(),
      }),
      columnHelper.accessor("email", {
        header: () => "Email",
        cell: (info) => info.getValue(),
      }),
      columnHelper.display({
        id: "actions",
        cell: (row) => (
          <Button
            edit
            onClick={() => handleDeleteSubscriber(row.row.original.id)}
          >
            <Trash size={16} color="#333333" />
          </Button>
        ),
      }),
    ];
  }

  const table = useReactTable({
    data: tableData,
    columns,
    state: {
      sorting,
    },
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    initialState: {
      pagination: {
        autoResetPageIndex: true,
        pageSize: 5,
      },
    },
  });

  return (
    <div className="table-content-container">
      <table>
        <thead>
          {table?.getHeaderGroups()?.map((headerGroup) => (
            <tr key={headerGroup?.id}>
              {headerGroup?.headers?.map((header, index) => (
                <th key={header?.id}>
                  {header?.isPlaceholder ? null : (
                    <div className="header-content">
                      <p>
                        {flexRender(
                          header?.column?.columnDef?.header,
                          header?.getContext(),
                        )}
                      </p>

                      {index !== headerGroup?.headers?.length - 1 && (
                        <CaretUpDown
                          size={32}
                          color="#919191"
                          weight="fill"
                          onClick={header?.column?.getToggleSortingHandler()}
                        />
                      )}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>

        <tbody>
          {table?.getRowModel()?.rows?.map((row) => (
            <tr key={row?.id}>
              {row?.getVisibleCells()?.map((cell) => (
                <td key={cell?.id}>
                  {flexRender(
                    cell?.column?.columnDef?.cell,
                    cell?.getContext(),
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>

        <tfoot>
          {table?.getFooterGroups()?.map((footerGroup) => (
            <tr key={footerGroup?.id}>
              {footerGroup?.headers?.map((header) => (
                <th key={header?.id}>
                  {header?.isPlaceholder
                    ? null
                    : flexRender(
                        header?.column?.columnDef?.footer,
                        header?.getContext(),
                      )}
                </th>
              ))}
            </tr>
          ))}
        </tfoot>
      </table>
    </div>
  );
};

export default TableContent;
