import { useEffect, useMemo, useState } from "react";

export const pageSizeOptions = [10, 25, 50] as const;

export function usePagination<T>(items: T[], resetKey: string) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState<number>(pageSizeOptions[0]);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const pageItems = useMemo(() => {
    const firstIndex = (currentPage - 1) * pageSize;
    return items.slice(firstIndex, firstIndex + pageSize);
  }, [currentPage, items, pageSize]);

  const setPageSize = (nextPageSize: number) => {
    setPageSizeState(nextPageSize);
    setPage(1);
  };

  return {
    currentPage,
    pageItems,
    pageSize,
    setPage,
    setPageSize,
    totalItems: items.length,
    totalPages,
  };
}
