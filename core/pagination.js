/**
 * Pagination Helper
 * Provides reusable pagination logic for tables
 */

export function createPagination(items, pageSize = 10) {
  let currentPage = 1;
  const totalPages = Math.ceil(items.length / pageSize);

  return {
    getCurrentPage: () => currentPage,
    getTotalPages: () => totalPages,
    getPageItems: () => {
      const start = (currentPage - 1) * pageSize;
      const end = start + pageSize;
      return items.slice(start, end);
    },
    nextPage: () => {
      if (currentPage < totalPages) {
        currentPage++;
        return true;
      }
      return false;
    },
    prevPage: () => {
      if (currentPage > 1) {
        currentPage--;
        return true;
      }
      return false;
    },
    goToPage: (page) => {
      if (page >= 1 && page <= totalPages) {
        currentPage = page;
        return true;
      }
      return false;
    },
    hasNext: () => currentPage < totalPages,
    hasPrev: () => currentPage > 1,
  };
}

export function renderPaginationControls(containerId, pagination, onPageChange) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const totalPages = pagination.getTotalPages();
  const currentPage = pagination.getCurrentPage();

  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 12px; padding: 8px;">
      <button
        class="pagination-btn"
        ${!pagination.hasPrev() ? 'disabled' : ''}
        onclick="this.dispatchEvent(new CustomEvent('prev', {bubbles: true}))"
      >←</button>
      <span style="color: #666666; font-size: 13px;">
        Page ${currentPage} / ${totalPages}
      </span>
      <button
        class="pagination-btn"
        ${!pagination.hasNext() ? 'disabled' : ''}
        onclick="this.dispatchEvent(new CustomEvent('next', {bubbles: true}))"
      >→</button>
    </div>
  `;

  container.addEventListener('prev', () => {
    if (pagination.prevPage()) {
      onPageChange();
    }
  });

  container.addEventListener('next', () => {
    if (pagination.nextPage()) {
      onPageChange();
    }
  });
}
