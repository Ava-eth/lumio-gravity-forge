// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title LumioGovernance
 * @dev Governance contract for platform decisions and creator verification
 */
contract LumioGovernance is Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _proposalIds;
    
    // Verification requirements
    struct VerificationCriteria {
        uint256 minFollowers;
        uint256 minTrades;
        uint256 minVolume;
        bool requiresKYC;
    }
    
    struct Proposal {
        uint256 id;
        address proposer;
        string title;
        string description;
        uint256 votesFor;
        uint256 votesAgainst;
        uint256 deadline;
        bool executed;
        ProposalType proposalType;
    }
    
    enum ProposalType {
        PLATFORM_FEE,
        VERIFICATION_CRITERIA,
        TREASURY_ALLOCATION,
        FEATURE_REQUEST
    }
    
    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    mapping(address => bool) public verifiedCreators;
    mapping(address => uint256) public creatorApplications;
    
    VerificationCriteria public verificationCriteria;
    
    // Events
    event ProposalCreated(uint256 indexed proposalId, address indexed proposer, string title);
    event VoteCast(uint256 indexed proposalId, address indexed voter, bool support);
    event ProposalExecuted(uint256 indexed proposalId);
    event CreatorVerified(address indexed creator);
    event CreatorApplicationSubmitted(address indexed creator, uint256 applicationId);
    
    constructor() {
        verificationCriteria = VerificationCriteria({
            minFollowers: 1000,
            minTrades: 10,
            minVolume: 1 ether,
            requiresKYC: false
        });
    }
    
    /**
     * @dev Submit application for creator verification
     */
    function applyForVerification() external {
        require(!verifiedCreators[msg.sender], "Already verified");
        require(creatorApplications[msg.sender] == 0, "Application already submitted");
        
        _proposalIds.increment();
        uint256 applicationId = _proposalIds.current();
        creatorApplications[msg.sender] = applicationId;
        
        emit CreatorApplicationSubmitted(msg.sender, applicationId);
    }
    
    /**
     * @dev Verify creator (admin function)
     */
    function verifyCreator(address creator) external onlyOwner {
        require(!verifiedCreators[creator], "Already verified");
        verifiedCreators[creator] = true;
        emit CreatorVerified(creator);
    }
    
    /**
     * @dev Batch verify creators
     */
    function batchVerifyCreators(address[] calldata creators) external onlyOwner {
        for (uint256 i = 0; i < creators.length; i++) {
            if (!verifiedCreators[creators[i]]) {
                verifiedCreators[creators[i]] = true;
                emit CreatorVerified(creators[i]);
            }
        }
    }
    
    /**
     * @dev Remove creator verification
     */
    function removeCreatorVerification(address creator) external onlyOwner {
        verifiedCreators[creator] = false;
    }
    
    /**
     * @dev Create governance proposal
     */
    function createProposal(
        string calldata title,
        string calldata description,
        ProposalType proposalType,
        uint256 votingDuration
    ) external returns (uint256) {
        require(votingDuration >= 1 days && votingDuration <= 7 days, "Invalid voting duration");
        
        _proposalIds.increment();
        uint256 proposalId = _proposalIds.current();
        
        proposals[proposalId] = Proposal({
            id: proposalId,
            proposer: msg.sender,
            title: title,
            description: description,
            votesFor: 0,
            votesAgainst: 0,
            deadline: block.timestamp + votingDuration,
            executed: false,
            proposalType: proposalType
        });
        
        emit ProposalCreated(proposalId, msg.sender, title);
        return proposalId;
    }
    
    /**
     * @dev Vote on proposal
     */
    function vote(uint256 proposalId, bool support) external {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.id != 0, "Proposal does not exist");
        require(block.timestamp <= proposal.deadline, "Voting period ended");
        require(!hasVoted[proposalId][msg.sender], "Already voted");
        
        hasVoted[proposalId][msg.sender] = true;
        
        if (support) {
            proposal.votesFor++;
        } else {
            proposal.votesAgainst++;
        }
        
        emit VoteCast(proposalId, msg.sender, support);
    }
    
    /**
     * @dev Execute proposal (admin function)
     */
    function executeProposal(uint256 proposalId) external onlyOwner {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.id != 0, "Proposal does not exist");
        require(block.timestamp > proposal.deadline, "Voting period not ended");
        require(!proposal.executed, "Proposal already executed");
        require(proposal.votesFor > proposal.votesAgainst, "Proposal rejected");
        
        proposal.executed = true;
        emit ProposalExecuted(proposalId);
    }
    
    /**
     * @dev Get proposal details
     */
    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        return proposals[proposalId];
    }
    
    /**
     * @dev Update verification criteria (admin function)
     */
    function updateVerificationCriteria(
        uint256 minFollowers,
        uint256 minTrades,
        uint256 minVolume,
        bool requiresKYC
    ) external onlyOwner {
        verificationCriteria = VerificationCriteria({
            minFollowers: minFollowers,
            minTrades: minTrades,
            minVolume: minVolume,
            requiresKYC: requiresKYC
        });
    }
    
    /**
     * @dev Check if address is verified creator
     */
    function isVerifiedCreator(address creator) external view returns (bool) {
        return verifiedCreators[creator];
    }
}