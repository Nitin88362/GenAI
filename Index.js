// AIzaSyBBUEWtATKqhPBnJqJXibZhDVRGVc2O1gQ
import { Chat, GoogleGenAI } from "@google/genai";
import readlineSync from 'readline-sync';
const History = [];
const ai = new GoogleGenAI({apiKey: "AIzaSyA9QjdEnIkf0XHzI-_ADVl2hAJma27Y604"});
async function Chating(userQuestion) {
    History.push({role: "user",
         parts: [{ text: userQuestion }]});
     const response = await ai.models.generateContent({
       model: "gemini-3-flash-preview",
       contents: History
     });
     History.push({role: "assistant",
         parts: [{ text: response.text }]});
     console.log(response.text);
}
async function main(){
 const userQuestion = readlineSync.question("Ask me anything: ");
 await Chating(userQuestion);
 main();
}
await main();