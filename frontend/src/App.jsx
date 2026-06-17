import { useState } from 'react'
import Keycloak from "keycloak-js";
import toast, { Toaster } from 'react-hot-toast'
import './App.css'
import { useEffect } from 'react';

const keycloak = new Keycloak({
  url: "http://localhost:8080",
  realm: "tickets-realm",
  clientId: "frontend"
});

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([])
  const [editedTicketId, setEditedTicketId] = useState(null)
  const [description, setDescription] = useState()
  const [ticketCount, setTicketCount] = useState()

  useEffect(() => {
    keycloak
      .init({
        onLoad: "check-sso",
        pkceMethod: "S256"
      })
      .then((auth) => {
        setAuthenticated(auth);

        if (auth) {
          setUser(keycloak.tokenParsed);
        }
      });
  }, []);

  useEffect(() => {
    if (user != null) {
      getTicketCount()
    }
  }, [user])

  async function callApi(path, options = {}) {
    try {
      await keycloak.updateToken(30);

      const response = await fetch(`http://localhost:3000${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${keycloak.token}`,
          ...(options.headers || {})
        }
      });

      const data = await response.json();
      if (response.ok) {
        return data
      } else {
        toast.error(data.message)
      }

    } catch (err) {
      console.log(err)
    }
    return null
  }

  async function getTickets(url) {
    const data = await callApi(url)
    if (data) {
      setTickets(data)
    } else {
      setTickets([])
    }
  }

  async function getTicketCount() {
    const data = await callApi("/api/tickets/count")
    if (data) {
      setTicketCount(data[0].count)
    }
  }

  async function callApiWithoutAuth(path, options = {}) {
    try {
      const response = await fetch(`http://localhost:3000${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
        }
      });

      const data = await response.json();
      if (response.ok) {
        return data
      }
    } catch (err) {
      setResult(err.toString());
    }
  }

  async function removeTicket(ticketId) {
    const data = await callApi("/api/tickets/" + ticketId, { method: "DELETE" })
    if (data) {
      toast.success("Usunięto")
      getTickets("/api/tickets")
      getTicketCount()
    }
  }

  async function health() {
    const data = await callApiWithoutAuth("/api/health")
    if (data) {
      toast.success(data.status)
    }
  }

  async function createTicket() {
    const description = document.getElementById("description").value;

    const data = await callApi("/api/tickets", {
      method: "POST",
      body: JSON.stringify({ description })
    });

    if (data) {
      toast.success("Dodano, ID: " + data[0].id)
      getTickets("/api/tickets")
      getTicketCount()
    }
  }

  async function applyChanges() {
    const data = await callApi("/api/tickets/" + editedTicketId, { method: "PUT", body: JSON.stringify({ description }) })
    if (data) {
      toast.success("Zmieniono")
      getTickets("/api/tickets")
      setEditedTicketId(null)
    }

  }

  return (
    <>
      {!authenticated ? (
        <button onClick={() => keycloak.login()}>
          Login by Keycloak
        </button>
      ) : (
        <>
          <p>
            Logged as: <b>{user?.preferred_username} ({user?.email})</b>
          </p>
          {ticketCount != null && <p>Ticket count: {ticketCount}</p>}

          <button
            onClick={() =>
              keycloak.logout({
                redirectUri: "http://localhost:5173"
              })
            }
          >
            Logout
          </button>

          <hr />

          <button onClick={() => getTickets("/api/tickets")}>
            Your tickets
          </button>

          <button onClick={() => getTickets("/api/admin/tickets")}>
            All tickets
          </button>

          <button onClick={health}>
            Health
          </button>

          <h2>New ticket</h2>

          <textarea id="description" placeholder="Ticket description"></textarea>

          <button onClick={createTicket}>
            Add ticket
          </button>

          <h2>Tickets</h2>

          <table style={{ width: "100%" }}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Email</th>
                <th>Description</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tickets.map(t => <tr key={t.id}>
                <td>{t.id}</td>
                <td>{t.email}</td>
                <td>
                  {(editedTicketId === t.id) ? <> <textarea placeholder='Edit ticket description' onInput={e => setDescription(e.target.value)}>{t.description}</textarea> <button onClick={applyChanges}>Save</button></> : t.description}
                </td>
                <td>{user?.email === t.email &&
                  <>
                    <button onClick={() => removeTicket(t.id)}>Usuń</button>
                    <button onClick={() => setEditedTicketId(t.id) && setDescription(t.description)}>Edytuj</button>
                  </>}</td>
              </tr>)}
            </tbody>
          </table>

          <Toaster
            position="bottom-right"
            reverseOrder={false}
          />
        </>
      )}
    </>
  )
}

export default App
