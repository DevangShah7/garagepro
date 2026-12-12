import * as React from 'react'

export function Table({ className = '', ...rest }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <table className={className} {...rest} />
}

export function TableHeader({ className = '', ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={className} {...rest} />
}

export function TableBody({ className = '', ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={className} {...rest} />
}

export function TableRow({ className = '', ...rest }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={className} {...rest} />
}

export function TableCell({ className = '', ...rest }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={['px-4 py-2', className].join(' ').trim()} {...rest} />
}

export function TableHeaderRow({ className = '', ...rest }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={className} {...rest} />
}
