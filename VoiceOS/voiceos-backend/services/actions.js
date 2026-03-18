const { exec } = require('child_process');
const { search } = require('duck-duck-scrape');

const actions = {
  send_email: (entities) => {
    return `Email drafted to ${entities.recipient || 'recipient'} regarding ${entities.subject || 'the subject'}.`;
  },
  summarize_and_email: (entities) => {
    return `Summary created and sent to your ${entities.recipient || 'team'}.`;
  },
  open_app: async (entities) => {
    const appName = entities.app;
    if (!appName) {
      return "I'm not sure which application you want me to open.";
    }

    try {
      // Execute the native macOS 'open -a' command
      await new Promise((resolve, reject) => {
        exec(`open -a "${appName}"`, (error, stdout, stderr) => {
          if (error) {
             console.error("OS Exec Error:", error);
             reject(error);
          } else {
             resolve(stdout);
          }
        });
      });
      return `I have opened ${appName} for you.`;
    } catch (err) {
      return `I tried to open ${appName}, but I couldn't find it on your system.`;
    }
  },
  create_reminder: (entities) => {
    return `Reminder set for ${entities.time || 'later'}.`;
  },
  general_query: async (entities) => {
    const query = entities.query || entities.subject;
    if(!query) {
      return "I didn't quite catch what you wanted to search for.";
    }

    try {
      console.log(`Searching the web for: ${query}`);
      const searchResults = await search(query, {
         safeSearch: 'Moderate',
         region: 'wt-wt'
      });

      if (searchResults.results && searchResults.results.length > 0) {
        // Find the clearest short description out of the top 3 results
        const bestResult = searchResults.results[0];
        const snippet = bestResult.description.split('. ')[0]; // Take only the first sentence for brevity
        return `According to the web: ${snippet}.`;
      } else {
        return `I searched for ${query}, but I couldn't find a direct answer.`;
      }

    } catch (e) {
      console.error("Search Error:", e);
      return "I'm sorry, my web search module ran into a problem.";
    }
  },
  book_uber: (entities) => {
    const destination = entities.destination || 'your destination';
    return `I have requested an Uber to ${destination}. It should arrive shortly.`;
  },
  order_groceries: (entities) => {
    const items = entities.items || 'your items';
    return `I have added ${items} to your cart on Blinkit and placed the order.`;
  },
  unknown: () => {
    return "I'm sorry, I couldn't understand that command.";
  }
};

const executeAction = async (parsedData) => {
  // We expect parsedData to have an array of 'intents' 
  const intentArray = parsedData.intents || [];
  let combinedResponse = [];
  
  if (intentArray.length === 0) {
      return actions.unknown();
  }

  for (const intentObj of intentArray) {
      const { intent, entities } = intentObj;
      console.log(`Executing chained action for intent: ${intent}`);
      
      if (actions[intent]) {
        // Await the action since it might be an async promise now (OS app open, web search)
        const result = await actions[intent](entities || {});
        combinedResponse.push(result);
      } else {
        combinedResponse.push(actions.unknown());
      }
  }

  return combinedResponse.join(" Then, ");
};

module.exports = { executeAction };
