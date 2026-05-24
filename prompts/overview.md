proofreader draft
# Build a chrome extension that helps you proofread your texts and conversations before you hit send

Goal: Proofread or improve the grammar of your texts

Product name: "PROOFER"

# Description & Details

- The extension gives user several options to proofread their text in their choice of style, whenever they type something on an input box or text box

# Features

- Proofread your texts or paragraphs whenever you type out something in a text box, using several style options

- Bring your own LLM: extension relies on your provided LLM server url such as Ollama or LM studio so that the data you send or receive remains secure

# User stories and all possible conditions / flows

- Chrome extension is installed, but is not configured or used. User will not see any changes to any web page

- User clicks on extension, extension opens a small pop up window, showing the name of product & logo at top, and list of settings below it

- User must add their LLM server url and api key. api key field is optional in case they have configured their server to be open. The url must be one of LM studio, Ollama or Gemini api. By default it will use gemma 4 for now

- User opens a web app or page, user types some text or sentence at some input or text box, the extension detects the element where user is typing. User then selects the text manually and right clicks to open context menu, and clicks on a new option called "Proofread this" which further opens style they want such as Proofread only, professional, shorten, etc. User selects a style, Extension then copies selected text, processes it, returns the new text in a suggested box, user clicks on either cross button to reject it, or check button to accept the changes and replace the original text with the new one.

- All data is stored in the user's desktop

- User can disable the extension for specific web pages or domains by adding those pages or domains to the disabled list in the settings. User can also use regex to disable the extension for a group of web pages or domains.

# Technical details and implementation

### Build the chrome extension

- Write the code to build the chrome extension with the necessary features as described.

- Write the code as per chrome's manifest V3 or the latest manifest available

- The extension should work in Google chrome and Microsoft edge. If it's possible to support any other browser as well, support that browser too.

- All information and data should be stored in the user's desktop, and not on any server or cloud.

### Theme and design

- In the assets folder, logo design and full logo design with text has been provided to integrate it into the extension.
    - Use logo.png
    - If you require any other design assets or a different size of logo, you may write temporary javascript scripts in /scripts folder to achieve that.

- Use a shade of white (that is soft on eyes, used in modern web apps) and soft purple as the primary colors for the extension's theme and design. You can use any other complementary colors as well, but make sure to maintain a modern and clean look.

### API for AI proofreading

- The Pop Up: Display a pop up when user clicks on the extension. Pop up should be sized decent and not too big. Display logo at top, Input box or URL including currently added ones Input box of API key including currently added one, Collapsible input list of disabled websites and urls, and in the bottom write In small 50% opacity or in gray text "Made with Love". This shall be customizable via a constant in the code.

- As figured, the extension will use the provided LLM server URL and Gemma 4 for processing the input. However for future additions, write the code in such a way so that More AI models can be used or can be selected by client instead of just relying on Gemma 4

### Logic and Processing

- When a web page is in focus AND DOM is fully loaded, the extension should start it's work in the background

- Detect / Observe for events when user types something in order to find the input or text box element. Show a small tip tool at the top of caret to indicate if the user wants to proofread this or not

- When user requests proofreading, only copy the selected text and upon approval, replace the text only with newer results.

### Proofreading prompt
- This is the main prompt

```
System: You are a strict text-editing engine. Edit the provided input text according to the specific style rules below. You must maintain the user's original intent. Output ONLY the finalized text—no introduction, no explanation, no conversational filler, and no surrounding quotes.

Style Rules to Apply:
[STYLE_INSTRUCTION]

Input: "[Insert User Text Here]"
Output:
```

- Here are the available style instructions that user can choose from:

    1. Proofread (Default)
    "Fix all typos, mechanical errors, grammar mistakes, and punctuation slip-ups. Do not change the vocabulary, sentence structure, or length. Preserve the user's original tone exactly."

    2. Rephrase
    "Rewrite the text to improve flow, clarity, and phrasing. Keep the core meaning identical, but vary the sentence structure and word choice to make it sound more fluid and polished. Do not change the overall tone level (e.g., do not make casual text formal)."

    3. Professional
    "Elevate the tone to be formal, polite, and business-appropriate. Replace casual slang, textspeak, and abbreviations with professional equivalents. Ensure the output is structured cleanly for a workplace or official context."

    4. Shorten
    "Condense the text radically. Eliminate all redundant words, filler phrases, and unnecessary fluff. Deliver a direct, concise message that takes the absolute minimum amount of time to read."

### Testing

- For testing the extension is working properly, I'm not aware of the best tools, libraries or practices, so you may to your best judgement to decide how to test the extension properly, and write the code for testing accordingly. You can also write manual testing steps if you think that is more suitable.

### Libraries and tools to use

- Write the code in pure JavaScript, and use HTML and CSS for the design and theme of the extension.

- You may use either Tailwind CSS or vanilla CSS for the styling of the extension. Use Tailwind CSS preferably.

# Draft a final plan

- Based on the above details, features, user stories, technical details and implementation, draft a final plan to build the extension.

- If you think that I have missed out on any important detail or feature, something needs clarification, something is vague or ambigous, some part of the feature can be implemented better or in this way, or something is left out, then ask me about it before proceeding to the next step.
