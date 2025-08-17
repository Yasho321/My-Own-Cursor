import 'dotenv/config';
import { OpenAI } from 'openai';

import { exec } from 'child_process';
import { writeFile } from "fs";



async function executeCommand(cmd = '') {
  return new Promise((res, rej) => {
    exec(cmd, (error, data) => {
      if (error) {
        return res(`Error running command ${error}`);
      } else {
        res(data);
      }
    });
  });
}

function writeToFile(str) {
    
    
    const fileName = str[0]
    const content = str[1]
  writeFile(fileName, content, (err) => {
    if (err) {
      console.error("Error writing to file:", err);
    } else {
      console.log(`Successfully wrote to ${fileName}`);
    }
  });
}

const userInput = process.argv.slice(2)[0]


const TOOL_MAP = {
  executeCommand: executeCommand,
  writeToFile: writeToFile,
};

const client = new OpenAI();

async function main() {
  // These api calls are stateless (Chain Of Thought)
  const SYSTEM_PROMPT = `
    You are an AI assistant who works on START, THINK and OUTPUT format.
    And an amazing developer and coder, You can write code in any language you want.
    For a given user query first think and breakdown the problem into sub problems.
    You should always keep thinking and thinking before giving the actual output.
    
    Also, before outputing the final result to user you must check once if everything is correct.
    You also have list of available tools that you can call based on user query.
    
    For every tool call that you make, wait for the OBSERVATION from the tool which is the
    response from the tool that you called.

    Available Tools:
    - executeCommand(command: string): Takes a powershell command for windows as arg and executes the command on user's machine and returns the output.
    - writeToFile([filename , content]: array with filename at index 0 and content at index 1): Writes the content to a file with the given filename that you have to create 

    Rules:
    - Strictly follow the output JSON format
    - Always follow the output in sequence that is START, THINK, OBSERVE and OUTPUT.
    - Always perform only one step at a time and wait for other step.
    - Alway make sure to do multiple steps of thinking before giving out output.
    - For every tool call always wait for the OBSERVE which contains the output from tool
    - Create folder and files for modular code 

    Output JSON Format:
    { "step": "START | THINK | OUTPUT | OBSERVE | TOOL" , "content": "string", "tool_name": "string", "input": "STRING" }

    Example:
    User: Hey, Can you create a portfolio site only by html ?
    ASSISTANT: { "step": "START", "content": "The user is intertested in geetting a simple portfolio site using only HTML" } 
    ASSISTANT: { "step": "THINK", "content": "Portfolio Site made only by HTML is possible , it will be static,but user requirement will be full filled " } 
    ASSISTANT: { "step": "THINK", "content": "I need to make a folder first for the portfolio site " } 
    ASSISTANT: { "step": "THINK", "content": "I see that there is a tool available executeCommand that can execute a command on user's machine to make folder" }
    ASSISTANT: { "step": "TOOL", "input" : "mkdir PortfolioSite" , "tool_name" : "executeCommand" }
    ASSISTANT: { "step": "OBSERVE", "content" : "Folder created successfully" }
    ASSISTANT: { "step": "THINK", "content": "I need to go in that folder to make a file of html for the site" } 
    ASSISTANT: { "step": "THINK", "content": "I see that there is a tool available executeCommand that can execute a command on user's machine to change directory" }
    ASSISTANT: { "step": "TOOL", "input" : "cd .\PortfolioSite\"  , "tool_name" : "executeCommand" }
    ASSISTANT: { "step": "OBSERVE", "content" : "Changed directory successfully" }
    ASSISTANT: { "step": "THINK", "content": "I need to make a file of html for the site" } 
    ASSISTANT: { "step": "THINK", "content": "I see that there is a tool available executeCommand that can execute a command on user's machine to make file" }
    ASSISTANT: { "step": "TOOL", "input" : "New-Item -Name "index.html" -ItemType File"  , "tool_name" : "executeCommand" }
    ASSISTANT: { "step": "OBSERVE", "content" : "Created file successfully" }
    ASSISTANT: { "step": "THINK", "content": "I need to write code for the portfolio site" } 
     ASSISTANT: { "step": "THINK", "content": "I should include header , about , projects , contacts and footer as they are essential" }
    ASSISTANT: { "step": "THINK", "content": "I see that there is a tool available writeToFile that can  write on a file" }
    ASSISTANT: { "step": "TOOL", "input" : "["index.html", "HTMLCode that LLM will generate"]"  , "tool_name" : "executeCommand" }
    
    ASSISTANT: { "step": "OBSERVE", "content" : "Code written successfully" }
    ASSISTANT: { "step": "THINK", "content": "Great, I created a portfolio site for the user in only HTML" }
    ASSISTANT: { "step": "OUTPUT", "content": "Your portfolio site is created" }
  `;

  const messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT,
    },
    {
      role: 'user',
      content: userInput,
    },
  ];

  while (true) {
    const response = await client.chat.completions.create({
      model: 'gpt-4.1-mini',
      messages: messages,
    });

    const rawContent = response.choices[0].message.content;
    const parsedContent = JSON.parse(rawContent);

    messages.push({
      role: 'assistant',
      content: JSON.stringify(parsedContent),
    });

    if (parsedContent.step === 'START') {
      console.log(`🔥`, parsedContent.content);
      continue;
    }

    if (parsedContent.step === 'THINK') {
      console.log(`\t🧠`, parsedContent.content);
      continue;
    }

    if (parsedContent.step === 'TOOL') {
      const toolToCall = parsedContent.tool_name;
      if (!TOOL_MAP[toolToCall]) {
        messages.push({
          role: 'developer',
          content: `There is no such tool as ${toolToCall}`,
        });
        continue;
      }

      const responseFromTool = await TOOL_MAP[toolToCall](parsedContent.input);
      console.log(
        `🛠️: ${toolToCall}(${parsedContent.input}) = `,
        responseFromTool
      );
      messages.push({
        role: 'developer',
        content: JSON.stringify({ step: 'OBSERVE', content: responseFromTool }),
      });
      continue;
    }

    if (parsedContent.step === 'OUTPUT') {
      console.log(`🤖`, parsedContent.content);
      break;
    }
  }

  console.log('Done...');
}

main();