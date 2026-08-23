const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const backendHost = API_URL.replace(/\/api\/?$/, '');

/**
 * Normalizes absolute or relative image URLs.
 * Handles absolute HTTP/HTTPS addresses, base64 data URIs, and resolves relative upload paths.
 */
export const getImageUrl = (image) => {
  if (!image) return '';
  if (
    image.startsWith('http://') || 
    image.startsWith('https://') || 
    image.startsWith('data:')
  ) {
    return image;
  }
  const relativePath = image.startsWith('/') ? image : `/${image}`;
  return `${backendHost}${relativePath}`;
};
