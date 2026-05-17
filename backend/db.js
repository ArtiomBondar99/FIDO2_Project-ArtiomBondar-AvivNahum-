const USERS = [];

function getUserByEmail(email) {
  const cleanEmail = email.trim().toLowerCase();

  console.log("Searching user:", cleanEmail);
  console.log("Current users:", USERS);

  return USERS.find((user) => user.email === cleanEmail);
}

function getUserById(id) {
  return USERS.find((user) => user.id === id);
}

function createUser(id, email, passKey) {
  const cleanEmail = email.trim().toLowerCase();

  const user = {
    id,
    email: cleanEmail,
    passKey,
  };

  USERS.push(user);

  console.log("USER CREATED:");
  console.log(user);

  return user;
}

function updateUserCounter(id, counter) {
  const user = getUserById(id);

  if (!user) {
    throw new Error("User not found");
  }

  user.passKey.counter = counter;
  return user;
}

module.exports = {
  getUserByEmail,
  getUserById,
  createUser,
  updateUserCounter,
};