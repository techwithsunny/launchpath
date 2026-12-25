// A fixed locale and time zone: the server and the browser must print the same text, or React
// throws the page away and draws it again.
const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export const formatDateTime = (value: string | number | Date) =>
  `${dateTime.format(new Date(value))} UTC`;

export const formatCount = (value: number, maximumFractionDigits = 0) =>
  value.toLocaleString('en-GB', { maximumFractionDigits });
