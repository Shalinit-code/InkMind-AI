export interface SampleImageItem {
  id: string;
  label: string;
  description: string;
  url: string;
  filename: string;
  mimeType: string;
  suggestedQueries: string[];
}

export const SAMPLE_IMAGES: SampleImageItem[] = [
  {
    id: 'clean-lab-note',
    label: 'Clean Lab Note',
    description: 'Clear ballpoint handwriting with letters, digits, @ email, and symbols.',
    url: '/src/assets/images/sample_notes_clean_1798186774129.jpg',
    filename: 'clean-lab-note.jpg',
    mimeType: 'image/jpeg',
    suggestedQueries: ['7', 'A', 'Computer', '@', '42'],
  },
  {
    id: 'tilted-meeting-note',
    label: 'Tilted Meeting Note',
    description: 'Angled, warm-lit everyday handwriting with mild shadow for skew and contrast enhancement.',
    url: '/src/assets/images/sample_notes_blurry_1798186775708.jpg',
    filename: 'tilted-meeting-note.jpg',
    mimeType: 'image/jpeg',
    suggestedQueries: ['7', '5', 'Computer', '@', 'A'],
  },
];

export const HERO_IMAGE_URL = '/src/assets/images/hero_handwriting_scan_1798186773924.jpg';
export const STUDIO_DESK_URL = '/src/assets/images/studio_optical_desk_1798186774532.jpg';
