import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseMonetary(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === "") return 0;
  const num = Number(value);
  if (isNaN(num)) return 0;
  return Number(num.toFixed(2));
}

export function formatMonetary(value: string | number | undefined | null): string {
  const num = parseMonetary(value);
  return num.toFixed(2);
}

export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  
  return `${day}/${month}/${year}`;
}

export function getFileUrl(path: string | undefined | null): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  
  const cleanPath = path.replace(/^"|"$/g, '');
  
  // If we have an explicit API URL (e.g. in dev mode)
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl) {
    // If VITE_API_URL is "http://localhost:3005/api", we want "http://localhost:3005"
    const baseUrl = apiUrl.replace(/\/api\/?$/, '');
    // Ensure path starts with /
    const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
    return `${baseUrl}${normalizedPath}`;
  }
  
  return cleanPath;
}
