/** @format */

import React from "react";
import { Route, Redirect } from "react-router-dom";
import { isAuthenticated } from "./index";

const AdminRoute = ({ component: Component, ...rest }) => (
	<Route
		{...rest}
		render={(props) => {
			const { user, token } = isAuthenticated() || {};
			if (!token || !user?._id || user.activeUser === false) {
				return <Redirect to={{ pathname: "/signin", state: { from: props.location } }} />;
			}
			if (user.role !== 1 || user._id !== "663539b4eb1a090ebd349d65") {
				return <Redirect to="/" />;
			}
			return <Component {...props} />;
		}}
	/>
);

export default AdminRoute;
