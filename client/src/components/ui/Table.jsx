import React from 'react';
import { cn } from '@/utils/cn';

export const Table = ({
  children,
  columns,
  data,
  className = '',
  headerVariant = 'default',
  hoverRows = true
}) => {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full text-left text-sm border-collapse', className)}>
        {columns && data ? (
          <>
            <TableHeader variant={headerVariant}>
              <TableRow hover={hoverRows}>
                {columns.map((col, idx) => (
                  <TableHead
                    key={col.key || idx}
                    className={cn(
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.className
                    )}
                  >
                    {col.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row, rowIdx) => (
                <TableRow key={row.id || rowIdx} hover={hoverRows}>
                  {columns.map((col, colIdx) => (
                    <TableCell
                      key={col.key || colIdx}
                      className={cn(
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.isAction && 'opacity-100 transition-opacity duration-150 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100',
                        col.cellClassName
                      )}
                    >
                      {col.render ? col.render(row, rowIdx) : row[col.accessor || col.key]}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </>
        ) : (
          children
        )}
      </table>
    </div>
  );
};

export const TableHeader = ({ children, className = '', variant = 'default' }) => {
  return (
    <thead
      className={cn(
        'border-b border-border text-xs font-medium text-secondary',
        variant === 'emphasis' && 'bg-sand/30 dark:bg-white/5',
        className
      )}
    >
      {children}
    </thead>
  );
};

export const TableBody = ({ children, className = '' }) => {
  return (
    <tbody className={cn('divide-y divide-border bg-transparent', className)}>
      {children}
    </tbody>
  );
};

export const TableRow = ({ children, className = '', hover = true, ...props }) => {
  return (
    <tr
      className={cn(
        'group',
        hover && 'transition-colors duration-150 hover:bg-sand/20 dark:hover:bg-white/5',
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
};

export const TableHead = ({ children, className = '', ...props }) => {
  return (
    <th className={cn('px-3 py-3 font-medium', className)} {...props}>
      {children}
    </th>
  );
};

export const TableCell = ({ children, className = '', ...props }) => {
  return (
    <td className={cn('px-3 py-3 text-primary', className)} {...props}>
      {children}
    </td>
  );
};
