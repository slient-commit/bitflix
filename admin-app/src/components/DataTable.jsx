export default function DataTable({ columns, data, onEdit, onDelete, page, totalPages, onPageChange }) {
  if (!data || data.length === 0) {
    return <p style={{ color: "#888" }}>No data found.</p>;
  }

  return (
    <div>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 14,
        }}
      >
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderBottom: "2px solid #0f3460",
                  color: "#e94560",
                }}
              >
                {col.label}
              </th>
            ))}
            {(onEdit || onDelete) && (
              <th style={{ padding: "10px 12px", borderBottom: "2px solid #0f3460" }}>
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={row.uid || i} style={{ borderBottom: "1px solid #0f3460" }}>
              {columns.map((col) => (
                <td key={col.key} style={{ padding: "8px 12px" }}>
                  {col.render ? col.render(row[col.key], row) : row[col.key]}
                </td>
              ))}
              {(onEdit || onDelete) && (
                <td style={{ padding: "8px 12px" }}>
                  {onEdit && (
                    <button onClick={() => onEdit(row)} style={btnStyle}>
                      Edit
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(row)}
                      style={{ ...btnStyle, background: "#c0392b" }}
                    >
                      Delete
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {onPageChange && totalPages > 1 && (
        <div style={paginationStyle}>
          <button
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            style={pageBtnStyle}
          >
            &laquo;
          </button>
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            style={pageBtnStyle}
          >
            &lsaquo;
          </button>
          <span style={{ color: "#ccc", fontSize: 14 }}>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            style={pageBtnStyle}
          >
            &rsaquo;
          </button>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            style={pageBtnStyle}
          >
            &raquo;
          </button>
        </div>
      )}
    </div>
  );
}

const btnStyle = {
  padding: "4px 12px",
  marginRight: 6,
  background: "#0f3460",
  color: "#eee",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 12,
};

const paginationStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  marginTop: 16,
  padding: "12px 0",
};

const pageBtnStyle = {
  padding: "6px 12px",
  background: "#0f3460",
  color: "#eee",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 14,
};
