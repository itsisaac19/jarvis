import { setupGmailService } from "./services/gmailService";
import { setupNewsService } from "./services/newsService";
import { setupOneNoteService } from "./services/oneNoteService";

export const setupAllServices = () => {
    setupGmailService();
    setupNewsService();
    setupOneNoteService();
}