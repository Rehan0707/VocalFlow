const actions = {
  send_email: (entities) => {
    return `Email drafted to ${entities.recipient || 'recipient'} regarding ${entities.subject || 'the subject'}.`;
  },
  summarize_and_email: (entities) => {
    return `Summary created and sent to your ${entities.recipient || 'team'}.`;
  },
  open_app: (entities) => {
    return `Opening ${entities.app || 'application'} now.`;
  },
  create_reminder: (entities) => {
    return `Reminder set for ${entities.time || 'later'}.`;
  },
  general_query: (entities) => {
    return "I found some information regarding your query.";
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
        await new Promise(resolve => setTimeout(resolve, 600)); // simulate work
        combinedResponse.push(actions[intent](entities || {}));
      } else {
        combinedResponse.push(actions.unknown());
      }
  }

  return combinedResponse.join(" Then, ");
};

module.exports = { executeAction };
