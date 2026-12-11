export interface Comment {
  id: number;
  ticketId: number;
  authorId: number;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface NewComment {
  ticketId: number;
  authorId: number;
  body: string;
  createdAt: string;
}
